// The story arc as data: the five-act story of docs/verhaal/nieuw (storyarc_nieuw.js, field reference in its
// header), plus what older saves still need from the first version (storyarc_basis.js). Every module
// imports the arc from here.
//
// MISSION_IDS is append-only: its indices are in the saves and medal records. The ids of the first
// version come first (storyarc_basis.js), the missions of the current story come after them.
import * as NIEUW from './storyarc_nieuw.js';
import { MISSION_IDS as BASIS_MISSION_IDS, RETIRED_STEPS as BASIS_RETIRED_STEPS } from './storyarc_basis.js';
import { START_MONEY } from './economy.js';
import { LEGACY_ORDER, LEGACY_SCAN, LEGACY_MOVED, legacyPos, premovePos } from './storylegacy.js';
import { isChainStep, chainLoopbaanOf } from './career_chains_data.js';

// The flag of a save that was made with the chapter line (28-11): its steps are in the order of STEPS. A save without it comes from the
// release before; chapterLineMigrate reads that one in the old order once (scripts/storymigratie_h11h16_test.mjs). New games start with the flag.
export const CHAPTER_LINE_FLAG = 'hoofdstuklijn';
// Flag families the story no longer sets or reads: an old save that has them drops them on load (story.js loadStory). 'romantiek:' were the
// four small romance choices after O1, O4, O7 and O12; the story has no choices (owner, 10-12, #1385).
export const RETIRED_FLAG_PREFIXES = ['romantiek:'];
export const keepSavedFlag = (k) => typeof k === 'string' && !RETIRED_FLAG_PREFIXES.some((p) => k.startsWith(p));

// kept for the modules that ask which story a save or a handshake belongs to (there is only one now)
export const ARC_ID = 'nieuw';

export const SPEAKERS = NIEUW.SPEAKERS;
export const CHARACTERS = NIEUW.CHARACTERS;
export const PARTS = NIEUW.PARTS;
export const STEPS = NIEUW.STEPS;
export const WHY = NIEUW.WHY;
export const CLUES = NIEUW.CLUES;
export const MISSION_IDS = [...BASIS_MISSION_IDS, ...NIEUW.NEW_MISSION_IDS];
// Steps the 0.22 script retired; migration 1 of savemigrate.js drops them from old saves.
export const RETIRED_STEPS = BASIS_RETIRED_STEPS;
export const STEP_ALIAS = NIEUW.STEP_ALIAS;
export const BETWEEN_STEPS = NIEUW.BETWEEN_STEPS;
export const BRIDGES = NIEUW.BRIDGES;

// "Deel 1" for the date cards.
export const partNumber = (part) => (PARTS[part] ? PARTS[part].title.split(':')[0] : '');

// The chapter's own name for the menu (#912): the story is what the player follows, not the
// administration around it. "Akte 3: Aan de Eems" and "Deel 4: Nazomer" read as one calm list
// of chapters ("Aan de Eems", "Nazomer"), so the act numbers and the second "deel 4" disappear.
// The data itself keeps its titles; only the screen asks for this shorter form.
export function partName(part) {
  const title = PARTS[part] ? String(PARTS[part].title) : '';
  return title.replace(/^(?:Akte|Deel)\s+\d+\s*:\s*/i, '');
}

export const STEP_BY_ID = new Map(STEPS.map((s) => [s.id, s]));

export function stepAvailable(step) {
  return !!(step && step.built && PARTS[step.part] && PARTS[step.part].open);
}

// A def id ('pinautomaat') or the id of a mission step of the arc ('M02'): the hooks (cutscene preview, spelbot)
// know the steps by their story code, the saves by the def id.
export function missionIndexOf(id) {
  const i = MISSION_IDS.indexOf(id);
  if (i >= 0) return i;
  const step = STEP_BY_ID.get(id);
  return step && step.kind === 'mission' && step.mission ? MISSION_IDS.indexOf(step.mission) : -1;
}

// Is step k done? Finished or skipped (doneId), a mission the chain counts as
// passed, or an activity that a later, passed mission has made moot (old
// saves, missions played ahead). Shared by story.js and the save migration test.
// Een toegevoegde stap: N1 tot en met N8 (ronde 4) of een stap met `added: true` (de slotstappen F1 tot en met F6, verhaal-eind): zonder beloning, met migratie.
const isAdded = (s) => s.added === true || /^[NJ]\d+$/.test(s.id);
// where counting a passed step starts for an added activity: right behind it, or at its `mootAfter` step (storyarc_nieuw.js)
// May a step b that the chapter line of H11 to H16 moved to the back (M07 to M26 and the steps that went with them) make step a moot? Only if it stood behind a in the arc just
// before that move (storylegacy.js PREMOVE_ORDER): the other chapters designed their `mootAfter`, `mootNot` and `lateMove` against that order. A step b that did not move: yes.
function legacyOk(a, b) {
  if (!LEGACY_MOVED.has(b)) return true;
  const ia = premovePos(a), ib = premovePos(b);
  if (ib == null) return false;                  // a new step of H11 to H16 (it has no place in that order) is no evidence of progress for any other step
  return ia == null || ib > ia;
}
// Loopbaanketens (#1393): once career_chains.js registers a mode, a chain step is skipped by nextStoryStep until the player chose 'dieper' for its loopbaan, and no later
// mission makes it moot (stepDone). Without a mode (tests, save tools) the arc behaves as before. mode: { active(loopbaan): boolean }
let chainMode = null;
export function setChainMode(mode) { chainMode = mode && typeof mode.active === 'function' ? mode : null; }
export const chainHeld = (step) => !!chainMode && !!step && isChainStep(step.id) && !chainMode.active(chainLoopbaanOf(step.id));
export const chainExempt = (id) => !!chainMode && isChainStep(id);
const mootFrom =(s) => { if (!s.mootAfter) return 0; const i = STEPS.findIndex((q) => q.id === s.mootAfter); return i < 0 ? 0 : i; };
// Kan-stappen (G12, 11-12; storyarc_nieuw.js ELECTIVE_STEP_IDS): like chainMode, the game switches them on (story.js setElectiveMode(true)); without
// that (tests, save tools) the arc reads as before and every step comes in turn. opts.legacy: read the arc as before for one call (electiveMigrate).
let electiveMode = false;
export function setElectiveMode(on) { electiveMode = !!on; }
export const electiveModeOn = () => electiveMode;
export function stepDone(k, doneId, missionPassed, opts = {}) {
  const passed = (s) => doneId(s.id) || (s.kind === 'mission' && missionIndexOf(s.mission) >= 0 && missionPassed(missionIndexOf(s.mission)));
  const step = STEPS[k];
  if (doneId(step.id)) return true;
  if (step.elective && electiveMode && !opts.legacy) return false;   // a kan-stap is only done when it was played: a passed mission never makes it moot, it stays open in Te doen
  if (chainMode && isChainStep(step.id)) return false;   // a chain step is only done when it was played: a passed mission never makes it moot
  if (step.kind === 'mission') return passed(step);
  // de nieuwe stappen N1 tot en met N8 (ronde 4): een oude save die verder is, heeft ze nooit gezien en speelt ze niet meer (ADDED_STEPS hieronder)
  // `mootAfter` (chapter line 28-11): a step that moved in the arc is only made moot by what followed it in the story an old save knows
  // A moved step that is not an added one (T1, T2, V1, A1, ...) carries `mootAfter` too (chapter line H4 to H6, 28-11); `mootNot` lists steps that now stand behind it but were in front of it in the old order (M04, M06, M07, M08
  // until their chapters): they say nothing about whether an old save had passed it.
  if (isAdded(step) || step.mootAfter) {
    // `mootBoth`: step ids that together prove an old save was past this step, where one of them now stands in front of it (N6 behind T2: T2 done and M10 passed)
    if (step.mootBoth && step.mootBoth.every((id) => { const q = STEPS.find((x) => x.id === id); return !!q && (doneId(q.id) || passed(q)); })) return true;
    // `mootAfter` names a step that H11 to H16 moved to the back (M11, M13 ...): the steps from it on are then the ones that came after it in the old order (a moved step by its
    // place in storylegacy.js LEGACY_ORDER, any other step by its place in PREMOVE_ORDER, the order the other chapters designed their mootAfter against)
    const ankerVerplaatst = !!step.mootAfter && LEGACY_MOVED.has(step.mootAfter) && legacyPos(step.mootAfter) != null;
    for (let j = Math.max(k + 1, ankerVerplaatst ? 0 : mootFrom(step)); j < STEPS.length; j++) {
      if (step.mootNot && step.mootNot.includes(STEPS[j].id)) continue;
      if (STEPS[j].lateMove) continue;   // `lateMove` (storyarc_nieuw.js): a step that jumped far ahead in the arc (N12, H10) is no evidence for the steps it jumped over
      if (!isAdded(step) && STEPS[j].kind !== 'mission') continue;   // a step that is not an added one is made moot by a passed mission only, as before
      if (!(doneId(STEPS[j].id) || passed(STEPS[j]))) continue;
      const q = STEPS[j].id;
      if (ankerVerplaatst) {
        const moved = LEGACY_MOVED.has(q);
        const pq = moved ? legacyPos(q) : premovePos(q), pa = moved ? legacyPos(step.mootAfter) : premovePos(step.mootAfter);
        if (pq == null || pa == null ? !moved : pq >= pa) return true;
        continue;
      }
      // a step that the chapter line moved to the back counts by its place in the old order: from `mootAfter` on when the step names one, else only when it stood behind this step
      // (M08 done says nothing about N10, which an old save still had ahead of it)
      if (step.mootAfter && LEGACY_MOVED.has(q) && legacyPos(step.mootAfter) != null && legacyPos(q) != null) { if (legacyPos(q) >= legacyPos(step.mootAfter)) return true; continue; }
      if (legacyOk(step.id, q)) return true;
    }
    return false;
  }
  for (let j = k + 1; j < STEPS.length; j++) if (STEPS[j].kind === 'mission' && passed(STEPS[j]) && legacyOk(step.id, STEPS[j].id)) return true;
  return false;
}

// The part that follows the finale (Deel 4): it carries `after`, the part whose end card has to play first.
export const FINALE_PART = 'ontzet';
// Is step s the first of a part that follows a finale (storyarc_nieuw.js PARTS.*.after)?
const isContinuation = (s, lastPart) => s.part !== lastPart && !!PARTS[s.part] && !!PARTS[s.part].after;

// The next step to play, or { end: part } where the built story stops. A continuation (Deel 4) waits for the
// end card of the part it follows: cardSeen(part) tells whether that card has played; without it (a save
// summary, the calendar of an old save) the continuation counts as open. `skip` holds step ids the caller's
// save predates (a migration reads the story as it was before them, passedBetweenSteps below).
// opts.pick: the id of a kan-stap the player picked (story.js pickElective): it is played where it stands, as long as the story has passed
// its place; every other open kan-stap is passed over. opts.legacy: the arc as it was before the kan-stappen (electiveMigrate).
export function nextStoryStep(doneId, missionPassed, cardSeen, skip = null, opts = {}) {
  let lastPart = 'kop';
  const sd = (k) => stepDone(k, doneId, missionPassed, opts);
  for (let k = 0; k < STEPS.length; k++) {
    const s = STEPS[k];
    if (skip && skip.has(s.id)) continue;
    if (chainHeld(s) && !sd(k)) continue;   // a chain step of a loopbaan the player did not deepen (career_chains.js)
    if (s.elective && electiveMode && !opts.legacy && s.id !== opts.pick && !sd(k)) continue;   // a kan-stap (storyarc_nieuw.js ELECTIVE_STEP_IDS): the story goes on without it
    if (cardSeen && isContinuation(s, lastPart) && !cardSeen(PARTS[s.part].after) && !sd(k)) return { end: PARTS[s.part].after, next: null, finale: true };
    // a step that is not built blocks the story, unless the save has it done (a dev jump, or the acts built side by side)
    if (!stepAvailable(s) && !sd(k)) return { end: lastPart, next: s };
    lastPart = s.part;
    if (!sd(k)) return s;
  }
  return { end: lastPart, next: null, finale: true };
}

// --- kan-stappen (G12, kwaliteitsronde 0.70, #1460) -------------------------------------------------------------------------
// The kan-stappen the player can pick now: every elective the story has passed (it stands in front of the next step that is not a kan-stap)
// and that was not played. In story order. Samen spelen: per speler (#429), from the player's own done set.
export const ELECTIVE_FLAG = 'kanstappen';
export function openElectives(doneId, missionPassed, cardSeen = null) {
  if (!electiveMode) return [];
  const nx = nextStoryStep(doneId, missionPassed, cardSeen);
  const at = nx && nx.id ? STEPS.indexOf(nx) : nx && nx.next ? STEPS.indexOf(nx.next) : STEPS.length;
  const until = at < 0 ? STEPS.length : at;
  const out = [];
  for (let k = 0; k < until; k++) if (STEPS[k].elective && stepAvailable(STEPS[k]) && !stepDone(k, doneId, missionPassed)) out.push(STEPS[k].id);
  return out;
}
// A save from before the kan-stappen (without ELECTIVE_FLAG), once: a save that stood on a step that is now a kan-stap keeps playing it (pick),
// so it never loses its place or gets stuck. Nothing is added to its done set: a kan-stap it passed without playing (missions played ahead) is
// open in Te doen, and adding it would count as evidence for the steps in front of it (an added step is moot once a later activity is done).
// Returns { pick: id or null }.
export function electiveMigrate(done, flags, missionPassed = () => false, cardSeen = null) {
  const has = (c, id) => (c instanceof Set ? c.has(id) : Array.isArray(c) && c.includes(id));
  if (!electiveMode || has(flags, ELECTIVE_FLAG)) return { pick: null };
  const old = nextStoryStep((id) => has(done, id), missionPassed, cardSeen, null, { legacy: true });
  return { pick: old && old.elective ? old.id : null };
}

// An old save (without CHAPTER_LINE_FLAG) is read once in the order of the release before the chapter line (storylegacy.js): the moved and new
// steps of H11 to H16 and the slot that save had already passed (a step that came after them in the old order is done) are returned, to be
// added to its done set. In the order of the new line the same rule would close the steps of a player who walks the new order, so it only
// runs for a save without the flag. `flags` is the save's flag list (or a Set); the second part of the answer is what to add.
export function chapterLineMigrate(done, flags, missionPassed = () => false) {
  const has = (c, id) => (c instanceof Set ? c.has(id) : Array.isArray(c) && c.includes(id));
  if (has(flags, CHAPTER_LINE_FLAG)) return [];
  // a between-step that a v:1 save got closed (passedBetweenSteps) is no progress of the player: it says nothing about what he passed
  const passedStep = (q) => (!BETWEEN_STEPS.includes(q.id) && has(done, q.id)) || (q.kind === 'mission' && missionIndexOf(q.mission) >= 0 && missionPassed(missionIndexOf(q.mission)));
  const out = [];
  for (const step of STEPS) {
    if (!LEGACY_SCAN.has(step.id) || has(done, step.id)) continue;
    const px = legacyPos(step.id);
    if (px == null) continue;
    if (STEPS.some((q) => q !== step && legacyPos(q.id) != null && legacyPos(q.id) > px && (isAdded(step) ? passedStep(q) : q.kind === 'mission' && passedStep(q)))) out.push(step.id);
  }
  return out;
}

// The between-steps of #845 were added to the arc after the first story save format (v:1), so that save's done set
// does not know them. Reading the v:1 save in the old step order (nextStoryStep without them) says where it stood:
// a between-step the save had already passed goes into done, one that was still ahead stays open so the player gets
// the side activity. Returns the ids to add. story.js applyStorySave and coopverhaal.js (a guest's own save) call it.
// De stappen N1 tot en met N12 (ronde 4 en 5, #1121) zijn later toegevoegd dan de eerste save-formaten: een oude save kent ze niet. Het zijn
// activiteiten zonder beloning: een oude save voorbij het invoegpunt heeft een latere missie gehaald en telt ze dan al als gedaan (stepDone);
// een oude save ervoor krijgt ze te spelen. Voor het v:1-tussenstuk lezen we die save in de oude volgorde, zonder deze stappen.
export const ADDED_STEPS = STEPS.filter(isAdded).map((s) => s.id);
export function passedBetweenSteps(done, missionPassed = () => false) {
  const have = (id) => (done instanceof Set ? done.has(id) : done.includes(id));
  // a v:1 save is read in the order of the release before the chapter line (storylegacy.js LEGACY_ORDER), not in the order of STEPS: the chapter line
  // moved missions (M07 to M26) behind the loopbanen, which would close or keep open the wrong between-steps
  const oldSteps = LEGACY_ORDER.map((id) => STEP_BY_ID.get(id)).filter((s) => s && !ADDED_STEPS.includes(s.id));
  const passedOld = (q) => have(q.id) || (q.kind === 'mission' && missionIndexOf(q.mission) >= 0 && missionPassed(missionIndexOf(q.mission)));
  const lastMission = oldSteps.reduce((m, q, i) => (q.kind === 'mission' && passedOld(q) ? i : m), -1);
  // the first step of the old order this save has not passed (a between-step does not count; an activity before a passed mission is moot)
  let next = oldSteps.findIndex((q, i) => !BETWEEN_STEPS.includes(q.id) && !passedOld(q) && (q.kind === 'mission' || i > lastMission));
  if (next < 0) next = oldSteps.length;
  return BETWEEN_STEPS.filter((id) => {
    const k = oldSteps.findIndex((s) => s.id === id);
    if (k < 0) return false;
    let f = k + 1;                    // the first step after this between-step that is not itself a between-step (V1-V3 follow each other)
    while (f < oldSteps.length && BETWEEN_STEPS.includes(oldSteps[f].id)) f++;      // in the old order too: k and next are indexes in oldSteps, so f must be as well (indexes in STEPS drift by the added steps)
    const own = STEPS.find((q) => q.id === id);
    // a between-step that moved (28-11, H4 to H6: T2 now stands in front of A1, V1 to V3 in front of M11) closes from the step named in `passedFrom` on, as the old save stood there
    const from = own && own.passedFrom ? oldSteps.findIndex((q) => q.id === own.passedFrom) : -1;
    if (from >= 0) return next >= from;
    return next > f; // the old next step lies past the step that follows this between-step
  });
}

// Mission indices in story order (built or not), for "has the story got
// this far" checks in the mission dialogue.
export const MISSION_STORY_ORDER = STEPS.filter((s) => s.kind === 'mission' && s.mission).map((s) => missionIndexOf(s.mission)).filter((i) => i >= 0);

// Story code ('H3') for a mission index, or null for missions outside the arc.
export function missionCode(i) {
  const s = STEPS.find((q) => q.kind === 'mission' && missionIndexOf(q.mission) === i);
  return s ? s.id : null;
}

// Loopbanen (#431): the story step where each loopbaan (loopbaan.js VAKKEN) turns up, in story order.
// This is a pointer, not a lock: the player may start a loopbaan earlier on their own, from its own startplek
// or the Loopbaan menu, and then the step counts as done (stapAfgeleidGedaan below, with loopbaan.js loopbanenGestart).
// A vak can be named at more than one step; loopbaanStap gives the first, loopbanenTot everything up to a step.
export const LOOPBAAN_STAPPEN = STEPS
  .filter((s) => Array.isArray(s.loopbanen) && s.loopbanen.length)
  .map((s) => ({ stap: s.id, deel: s.part, titel: s.title, loopbanen: [...s.loopbanen] }));
export function loopbanenBijStap(stapId) {
  const r = LOOPBAAN_STAPPEN.find((q) => q.stap === stapId);
  return r ? [...r.loopbanen] : [];
}
// A step that names loopbanen is done once every one of them has begun (#431): the player may start a loopbaan
// earlier on their own (its own startplek or the Loopbaan menu), and the story then passes the step. The step keeps
// its place: nothing is reordered; gestart(vak) answers whether that loopbaan has begun.
// The step the player is on (huidige) is never made done this way: a loopbaan that begins while they are on it (the
// trip or the mission itself) does not pull the step out from under them; that step finishes through its own goal.
// Een stap met loopbanen (#431): afgeleid uit wat de speler al begon. Puur een poort, er gaat geen geld doorheen.
export function stapAfgeleidGedaan(step, gestart, huidige = null) {
  if (!step || !Array.isArray(step.loopbanen) || !step.loopbanen.length) return false;
  if (huidige && step.id === huidige) return false;
  return typeof gestart === 'function' && step.loopbanen.every(gestart);
}
export function loopbaanStap(vak) {
  const r = LOOPBAAN_STAPPEN.find((q) => q.loopbanen.includes(vak));
  return r ? r.stap : null;
}
// Everything released up to and including this step (an unknown step: everything).
export function loopbanenTot(stapId) {
  const out = [];
  for (const r of LOOPBAAN_STAPPEN) {
    out.push(...r.loopbanen);
    if (r.stap === stapId) break;
  }
  return [...new Set(out)];
}

// The start budget lives in economy.js; re-exported for modules that ask the arc.
export { START_MONEY };

// Worst case money over the whole arc (planned steps included): start money,
// every requirement bought at its price, every mission at its minimum
// payout, side jobs counted as zero. `low` is the lowest balance right
// before a purchase, `margin` how much was left over there.
// payShare < 1 models a player who skips every mission (story.js pays that
// share) and buys only what is required.
export function computeMoneyTimeline(start = START_MONEY, payShare = 1) {
  let money = start;
  let low = Infinity;
  const rows = [];
  for (const s of STEPS) {
    const before = money;
    const cost = payShare < 1 && s.optional ? 0 : s.cost || 0;
    if (cost) low = Math.min(low, before - cost);
    const pay = s.kind === 'mission' ? Math.round((payShare < 1 ? (s.reward ?? 0) * payShare : (s.minReward ?? s.reward ?? 0))) : 0;
    money = before - cost + pay;
    rows.push({ id: s.id, part: s.part, title: s.title, built: stepAvailable(s), before, cost, pay, after: money, margin: cost ? before - cost : null });
  }
  return { rows, end: money, low };
}


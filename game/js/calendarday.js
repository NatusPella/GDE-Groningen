// Today in the game (calendar.js has the calendar itself): world.calendar
// = { day, seen }. A night passing (the clock jumping back more than four
// hours: midnight, sleeping, a late train) moves to the next day; story
// progress moves the date on and holds it (calendar.js storyBounds). Saved
// as `kalender` (savegame.js). Sets the sun's declination for the day, and
// shows the "Vandaag in Grunn" card on the first morning of a special day.
import { hoofdspeler } from './players.js';
import { getStoryBoundsView } from './storyquery.js';
import { getLedger, ledgerNacht } from './finance.js';
import { formatDay, specialsOn, specialDay, cardFor, clampDay, storyBounds, sunDeclinationDeg, isSpecial, upcomingSpecials, STEP_DAY, sleepAddsDay } from './calendar.js';
import { setSunDeclination } from './daynight.js';
import { showCard, cardsBusy } from './hudcards.js';
import { narrativeBusy } from './narrative.js';
import { isCinematicActive } from './cinematics.js';
import { isTrailerRunning } from './trailerstate.js';
import { playerBusy } from './busy.js';
import { ochtendKaart } from './ochtendkaart.js'; // #1623
import { getijRegel, stationBij } from './getij.js'; // #1460: de ochtendkaart zegt wanneer het hoog en laag water is
import { slaapDagStaat, meetDag } from './dagstaatbed.js'; // #1683: de dagstaat bij het bed
import './dagmetingbron.js'; // #1683: verhaalstappen, prestaties en kilometers in de dagstaat

import { NACHT_SPRONG, nachtVoorbij } from './dagwissel.js'; // #1647: één drempel voor kalender, kasboek, meubels en voetbalagenda
const NIGHT_JUMP = NACHT_SPRONG;
const CARD_FROM = 6, CARD_UNTIL = 22;
// a new game or a load first belongs to the story
const CARD_GRACE = 45;

let world = null;
let prevClock = null;
let graceUntil = 0;
let lastDecl = null;

function state(w) {
  if (!w.calendar) w.calendar = { day: 1, seen: [] };
  return w.calendar;
}

function bounds() {
  const sv = getStoryBoundsView();
  if (sv.end) return storyBounds({ end: true, part: sv.part, finale: !!sv.ending });
  return storyBounds({ id: sv.id });
}

// getStoryView counts the done steps of the whole arc (a quarter of a millisecond or more per call, 28-11 profile of the walk through the
// city): updateCalendar asked for it every frame. The bounds only move when the story does, so the frame loop reuses them for a short while;
// a new game, a load and a sleep always ask afresh.
const BOUNDS_TTL_MS = 500;
let boundsAt = -Infinity, boundsVal = null;
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
function boundsCached() {
  const t = nowMs();
  if (boundsVal && t - boundsAt >= 0 && t - boundsAt < BOUNDS_TTL_MS) return boundsVal;
  boundsVal = bounds(); boundsAt = t;
  return boundsVal;
}
function boundsFresh() { boundsVal = null; return boundsCached(); }

export function initCalendar(w) {
  world = w;
  const c = state(w);
  c.day = clampDay(c.day, boundsFresh());
  prevClock = null;
  graceUntil = (w.time || 0) + CARD_GRACE;
  window.__calendar = debugApi;
}

export function updateCalendar(dt, w) {
  world = w;
  const c = state(w);
  if (isTrailerRunning() || (typeof document !== 'undefined' && document.body.classList.contains('intro-montage'))) {
    // the trailer and the intro keep the look they were shot with
    prevClock = null;
    if (lastDecl !== null) { setSunDeclination(null); lastDecl = null; }
    return;
  }
  const h = ((w.clock % 24) + 24) % 24;
  const was = c.day;
  // #1297: een scène, missie of de fotomodus die de klok zelf zet (w.klokGezet) is geen nacht; slapen en reizen melden zich zelf of lopen vooruit
  if (w.klokGezet) { w.klokGezet = false; prevClock = null; }
  if (nachtVoorbij(prevClock, h)) c.day++;
  prevClock = h;
  c.day = clampDay(c.day, boundsCached());
  if (c.day !== was) dayChanged(c.day, was);
  if (c.day !== lastDecl) { setSunDeclination(sunDeclinationDeg(c.day)); lastDecl = c.day; }
  if (!w.dagBegin) w.dagBegin = meetDag(w); // #1683: de eerste nacht na het starten of laden heeft ook een beginmeting
  maybeCard(w, c, h);
}

// home.js after a sleep: a short jump back of the clock (a nap from 07:30 to 11:30 until the next morning) is the next
// day too; a longer one is already counted by updateCalendar (#1299).
export function noteSleep(w, fromHour, toHour) {
  ledgerNacht(getLedger(), fromHour, toHour); // #1647: het kasboek en zijn dagquota tellen dezelfde nacht
  const c = state(w);
  if (!sleepAddsDay(fromHour, toHour, NIGHT_JUMP)) return;
  const staat = slaapDagStaat(w); // #1683: wat je vandaag deed, één keer per nacht
  if (staat && typeof w.addMessage === 'function') w.addMessage(staat.tekst, 6, { kind: 'tip' });
  const was = c.day;
  c.day = clampDay(c.day + 1, boundsFresh());
  if (c.day !== was) dayChanged(c.day, was);
}

// de getijregel voor het station bij de speler (Delfzijl als de plek onbekend is); een fout in de regel houdt de kaart niet tegen
function getijKaartRegel(w, dag, uur) {
  try {
    const p = w && hoofdspeler(w);
    return getijRegel(p && Number.isFinite(p.x) && Number.isFinite(p.y) ? stationBij(p.x, p.y) : 'delfzijl', dag, uur);
  } catch (e) { return ''; }
}

function maybeCard(w, c, h) {
  if (h < CARD_FROM || h >= CARD_UNTIL || (w.time || 0) < graceUntil) return;
  const s = cardFor(c.day, c.seen);
  // #1623: zonder speciale kaart krijgt elke ochtend toch een kaartje (hooguit vier regels uit wat er al is), één keer per dag
  const o = s ? null : ochtendKaart({ info: formatDay(c.day), special: specialDay(c.day), komt: upcomingSpecials(c.day, 3), extra: [getijKaartRegel(w, c.day, h)], dag: c.day });
  if (!s && (!o || c.seen.includes(o.id))) return;
  if (typeof document !== 'undefined' && !document.body.classList.contains('game-started')) return;
  if (playerBusy(w, ['missionPhase', 'sideJob', 'challenge', 'race', 'pigeon', 'heliRun']).busy) return;
  if (isCinematicActive() || narrativeBusy() || cardsBusy()) return;
  if (o) {
    c.seen = c.seen.filter((id) => !/^ochtend-/.test(id)); c.seen.push(o.id);
    showCard(w, { kind: 'tip', kicker: 'Vandaag in Grunn', title: o.titel, body: o.regels.join(' '), voice: false, key: 'cal-' + o.id });
    return;
  }
  c.seen.push(s.id);
  showCard(w, { kind: 'tip', kicker: 'Vandaag in Grunn', title: s.card[0], body: s.card[1], icon: 'cal-' + s.icon, important: true, voice: false, key: 'cal-' + s.id });
}

// --- for the HUD, menus and other systems -------------------------------------------

// onDayChange(fn): fn({ day, from, info, special }) whenever the date moves
// (also as a 'daychange' event on window, same detail).
const listeners = new Set();
export function onDayChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function dayChanged(day, from) {
  const detail = { day, from, info: formatDay(day), special: specialDay(day) };
  for (const fn of listeners) { try { fn(detail); } catch (e) { console.error('daychange', e); } }
  if (typeof window !== 'undefined' && typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('daychange', { detail }));
}

export const today = (w = world) => (w ? state(w).day : 1);
export const todayInfo = (w = world) => formatDay(today(w));
// "Vrijdag 28 augustus" (pausemenu.js, the phone's status bar)
export const storyDate = (w = world) => todayInfo(w);
// the most important special day today, or null
export const todaySpecial = (w = world) => specialDay(today(w));
// is special day `id` (calendar.js SPECIAL_DAYS) on today?
export const isToday = (id, w = world) => isSpecial(id, today(w));
export const upcoming = (w = world, count = 4) => upcomingSpecials(today(w), count);

// --- save -------------------------------------------------------------------------------

export function getCalendarSave(w = world) {
  const c = w ? state(w) : { day: 1, seen: [] };
  return { v: 1, dag: c.day, gezien: [...c.seen] };
}

export function applyCalendarSave(w, d) {
  const c = state(w);
  const ok = d && typeof d === 'object' && d.v === 1;
  c.day = ok && Number.isFinite(d.dag) ? Math.max(1, Math.floor(d.dag)) : 1;
  c.seen = ok && Array.isArray(d.gezien) ? d.gezien.filter((id) => typeof id === 'string') : [];
  c.day = clampDay(c.day, bounds());
  prevClock = null;
  graceUntil = (w.time || 0) + CARD_GRACE;
}

const debugApi = {
  get: () => ({ ...state(world), info: todayInfo(), specials: specialsOn(today()).map((s) => s.id), bounds: bounds() }),
  set(n) { state(world).day = Math.max(1, n | 0); return this.get(); },
  stepDay: (id) => STEP_DAY.get(id),
};

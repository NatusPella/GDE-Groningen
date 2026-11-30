// The one discovery notice (#1415, 28-11). A new district, region, town, village, sight, viewpoint, vehicle or place arrives as a line of
// text at the top of the screen: no frame, no card, no film. It is the same spot and look as the place name (.hud-place in hud_panel.js:
// a kicker, the name big, a line and a second line, below the objective bar and the message card).
//
// Before, every discovery had its own way: a district card at the lower left with a "Moi!" stamp (cinematics.js, bigmoment.js), HUD cards
// "Nieuw gebied", "Verkend" and "Garage" (gebiedenlive.js, explorationlive.js, ownedvehicles.js), a pausing film "Ontdekt" for a sight
// and the place name itself. They all come through here now:
//   - one queue (notifyqueue.js, kind 'sighted'): a row when there are several, never during loading, a cutscene, a conversation, an
//     open menu or a result card; a running mission holds first discoveries (they do not expire);
//   - one timing: 4.6 to 7 s (sightingDuration), with a soft fade in and out (hud_panel.css);
//   - de-duplication: the same place within ten minutes gets one notice, also when two sources report it;
//   - Dutch text, a short line at most; local to the player (Samen spelen: a guest and the opener each see their own discoveries, nothing
//     goes over the net, whoever joins late or drops starts with an empty row).
// The pure half (kinds, makeSighting, sightingDuration, makeSightingMemory) has no DOM; the thin DOM half puts the text in the element
// hud_panel.js registers (bindSighting). Tests: scripts/sightingnotice_test.mjs.
import { enqueueNotice } from './notifyqueue.js';
import { isOverlayHeld } from './overlayhold.js';

import { devWarn } from './devwarn.js';
// kind -> kick: the small heading (Dutch, shown to the player); group: de-duplication group; keep: a first time that must not expire when
// the row is long or the player is busy for a while.
export const SIGHTING_KINDS = Object.freeze({
  district: { kick: 'Nieuwe buurt', group: 'place', keep: true },
  region: { kick: 'Nieuwe streek', group: 'place', keep: true },
  area: { kick: 'Nieuw gebied', group: 'place', keep: true },
  village: { kick: 'Ommeland', group: 'place', keep: false },
  place: { kick: 'Grunn', group: 'place', keep: false },
  sight: { kick: 'Ontdekt', group: 'place', keep: true },
  outskirts: { kick: 'Buiten de stad', group: 'place', keep: true },
  viewpoint: { kick: 'Uitkijkpunt', group: 'viewpoint', keep: true },
  stamp: { kick: 'Streek verkend', group: 'stamp', keep: true },
  garage: { kick: 'Nieuw voertuig', group: 'garage', keep: true },
});

export const SIGHTING_MIN_S = 4.6;     // fade in, the text, fade out (the CSS animation hud-place runs as long)
export const SIGHTING_MAX_S = 7;       // a long line does not stay longer than this
export const SIGHTING_REPEAT_S = 600;  // the same place (same group) not again within ten minutes
export const MAX_NAME = 40;
export const MAX_LINE = 110;
export const MAX_EXTRA = 70;

const clip = (s, max) => {
  const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
};

// The normalised discovery, or null when there is nothing to announce (no name or an unknown kind).
// inv: { kind, name, line?, extra?, kick?, key? }. kick overrides the heading of the kind (a place names its district).
export function makeSighting(inv) {
  if (!inv || typeof inv !== 'object') return null;
  const def = SIGHTING_KINDS[inv.kind];
  const name = clip(inv.name, MAX_NAME);
  if (!def || !name) return null;
  const kick = inv.kick === '' ? '' : clip(inv.kick || def.kick, 28);
  const line = clip(inv.line, MAX_LINE);
  const extra = clip(inv.extra, MAX_EXTRA);
  const id = String(inv.key || '').trim() || name.toLowerCase();
  return { kind: inv.kind, group: def.group, keep: !!def.keep, kick, name, line, extra, key: `${def.group}:${id}` };
}

// How long the notice stays: 2 s plus the characters of name, line and extra at 15 per second, between 4.6 and 7 s.
export function sightingDuration(m) {
  if (!m) return SIGHTING_MIN_S;
  const chars = (m.name || '').length + (m.line || '').length + (m.extra || '').length;
  const s = 2 + chars / 15;
  return Math.round(Math.min(SIGHTING_MAX_S, Math.max(SIGHTING_MIN_S, s)) * 10) / 10;
}

// The sentence for a screen reader: the kick and the name (the line under it is the explanation).
export const sightingSpeech = (m) => (m ? (m.kick ? `${m.kick}. ${m.name}` : m.name) : '');

// What has been announced already: per group and key the time of the last announcement. Pure: the clock comes from outside (seconds).
export function makeSightingMemory(window = SIGHTING_REPEAT_S) {
  const seen = new Map();
  return {
    // already announced inside the window?
    repeated(m, now) {
      if (!m) return true;
      const t = seen.get(m.key);
      return t !== undefined && now - t < window;
    },
    remember(m, now) { if (m) seen.set(m.key, now); },
    forget() { seen.clear(); },
    get size() { return seen.size; },
  };
}

// --- the DOM half ------------------------------------------------------------------------------------------------------------------
const memory = makeSightingMemory();
const nowS = () => (typeof performance !== 'undefined' && performance.now ? performance.now() / 1000 : Date.now() / 1000);
let els = null;      // { el, kick, name, line, extra, speak?, visible?() } (visible: the HUD rules allow the place name now)
let showing = false;
let hideT = 0;

// hud_panel.js registers the element of the place name: the one spot where discoveries appear.
export function bindSighting(e) {
  els = e || null;
  showing = false;
  clearTimeout(hideT);
}

// Is a discovery on screen? (The HUD rules count it as the place name, zone B.)
export const sightingShowing = () => showing;

const setText = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };

function hide() {
  showing = false;
  clearTimeout(hideT);
  if (els && els.el) els.el.classList.remove('on');
}

function display(m, more) {
  if (!els || !els.el) return false;
  const el = els.el;
  setText(els.kick, m.kick);
  setText(els.name, m.name);
  setText(els.line, m.line);
  // a row that was folded says there were more: "en 2 meer"
  setText(els.extra, more > 0 ? [m.extra, `en ${more} meer`].filter(Boolean).join(' · ') : m.extra);
  const dur = sightingDuration(m);
  if (el.style && el.style.setProperty) el.style.setProperty('--pl-dur', `${dur}s`);
  showing = true;
  el.classList.remove('on');
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { if (showing) el.classList.add('on'); });
  else el.classList.add('on');
  clearTimeout(hideT);
  hideT = setTimeout(hide, dur * 1000 + 100);
  if (els.speak) { try { els.speak(sightingSpeech(m)); } catch (e) { /* no screen reader is no disaster */ devWarn('sightingnotice', e); } }
  return true;
}

// Announce a discovery. opt: { ready?(): bool (the source waits until this is true), before?(): bool (just before showing: false = no longer
// applicable, the notice lapses quietly and onDrop follows), after?(shown): void (the source marks as seen now: shown is true when it really
// appeared, false when the same place was announced already), onDrop?(): the notice lapsed without being shown }.
// Returns 'invalid', 'repeated' or the queue's answer ('shown', 'waiting', 'merged').
export function announceSighting(inv, opt = {}) {
  const m = makeSighting(inv);
  if (!m) return 'invalid';
  const call = (fn, ...a) => { if (typeof fn === 'function') { try { fn(...a); } catch (e) { /* the source cleans up itself */ devWarn('sightingnotice', e); } } };
  if (memory.repeated(m, nowS())) { call(opt.after, false); return 'repeated'; }
  return enqueueNotice('sighted', {
    key: m.key,
    surface: 'sighted',
    text: `${m.name} ${m.line}`,
    duration: sightingDuration(m),
    keep: m.keep,
    ready: () => !isOverlayHeld('locatie') && (!els || typeof els.visible !== 'function' || els.visible()) && (typeof opt.ready === 'function' ? opt.ready() : true),
    show: (it) => {
      // two sources reporting the same place: whoever comes second lapses quietly
      if (memory.repeated(m, nowS())) { call(opt.after, false); return; }
      if (typeof opt.before === 'function' && opt.before() === false) { call(opt.onDrop); return; }
      if (!display(m, it && it.more ? it.more : 0)) { call(opt.onDrop); return; }
      memory.remember(m, nowS());
      call(opt.after, true);
    },
    until: () => !showing,
    cut: hide,
    onDrop: opt.onDrop,
    // the director (notifydirector.js): several discoveries waiting become one "3 nieuwe ontdekkingen"; those folded count as seen
    folded: () => { memory.remember(m, nowS()); call(opt.after, true); },
    // items: the waiting ones (and an earlier summary); those folded count as seen
    summary: (n, items = []) => {
      const sum = sightingSummaryOf(n);
      if (!sum) return null;
      const fold = () => { for (const i of items) { if (i && typeof i.folded === 'function') call(i.folded); } };
      return {
        key: 'sighted-samen', surface: 'sighted', text: `${sum.name} ${sum.line}`, duration: sightingDuration(sum), keep: true,
        ready: () => !isOverlayHeld('locatie') && (!els || typeof els.visible !== 'function' || els.visible()),
        show: () => { fold(); display(sum, 0); },
        until: () => !showing, cut: hide, folded: fold,
      };
    },
  });
}

// "N nieuwe ontdekkingen" in place of a row of waiting discoveries (the director folds them, notifyqueue.js collapse): the normalised notice.
export function sightingSummaryOf(n) {
  const count = Math.max(2, Math.floor(Number.isFinite(n) ? n : 2));
  return makeSighting({ kind: 'sight', name: `${count} nieuwe ontdekkingen`, line: 'Alles staat nu op je kaart.', kick: 'Ontdekt', key: 'samen' });
}

// For tests and a new game: forget everything.
export function resetSighting() { memory.forget(); hide(); }

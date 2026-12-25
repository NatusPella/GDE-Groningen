// Talk that runs during a mission or a quiet moment of the new story (the telephone briefings and
// the remarks between the pair while they work): a subtitle line with the speaker's name and colour,
// one after the other, never blocking anything. A line with a recording plays it (on the telephone
// channel); a text-only line stays up for its reading time (storytext.js readingTime) and nothing
// is played, so the flow never waits for audio. The talk waits while a cutscene, a phone call or
// the pause menu is up, and a new talk queues behind the one that is running.
//   playTalk(lines, { id, delay, onDone })   lines: storytext.js talkLines()
//   stopTalk()                               drop everything (mission over)
//   updateStoryTalk(dt, world)               story.js calls it every frame
//   holdTalkWhile(fn)                        a conversation with a panel of its own (beppe_gesprek.js): the talk waits
//                                            while fn() is true, and the line that was playing starts again afterwards
import { createSubtitle } from './subtitleui.js';
import { playCallVoice, stopVoiceEl, fadeStopVoiceEl } from './audio.js';
import { isCinematicActive } from './cinematics.js';
import { isCallActive } from './phonefeed.js';
import { noteSpoken } from './characters.js';
import { readingTime, talkLines, onStoryReady } from './storytext.js';
import { getSettings } from './settings.js';
import { lineSchedule, playedForm, cutFadeAt } from './dialogueform.js';
import { createTalkHold, rewindHeldLine } from './talkhold.js';
import { onReset } from './lifecycle.js';

const LINE_GAP = 0.25;
const TAIL = 0.35;

let queue = [];
let cur = null;
let subEl = null;
let shown = null;

// F3j (0.70): a conversation that has the screen and the voice itself (Beppe's kitchen table) holds the talk (talkhold.js)
const hold = createTalkHold();
export const holdTalkWhile = (fn) => hold.add(fn);
export const talkHeld = () => hold.held();

function element() {
  if (subEl) return subEl;
  subEl = createSubtitle({ id: 'story-talk', speaker: 'st-speaker', line: 'st-line' }); // het gedeelde ondertitelcomponent (subtitleui.js)
  return subEl;
}

function show(line) {
  if (typeof document === 'undefined') return;
  const sub = element();
  if (line && line !== shown) sub.set(line.speaker, line.text);
  shown = line;
  sub.visible(!!line);
}

export function playTalk(lines, { id = '', delay = 0, onDone = null } = {}) {
  if (!lines || !lines.length) { if (onDone) onDone(); return false; }
  queue.push({ id, lines: lines.map((l) => ({ ...l })), i: -1, t: 0, until: delay, onDone, delay });
  return true;
}

// Play talk lines for one or more scene IDs, loading their act bundle first if it has not arrived yet.
export function playTalkScenes(ids, talkOpts = {}, playOpts = {}) {
  return onStoryReady(ids, () => { playTalk(talkLines(ids, talkOpts), playOpts); });
}

export const talkActive = () => !!cur || queue.length > 0;

// debug and the story test: window.__storytalk
if (typeof window !== 'undefined') {
  window.__storytalk = {
    state: () => talkState(),
    // plays a scene of the script as a talk (loads its act first if needed)
    play: (id) => playTalkScenes(id, {}, { id }),
    stop: () => stopTalk(),
  };
}
export const talkState = () => ({ cur: cur ? { id: cur.id, i: cur.i, line: cur.lines[cur.i] && cur.lines[cur.i].text } : null, queued: queue.map((q) => q.id) });

// Drops everything. A talk that was cut off still ends for whoever waits for it: its onDone is called with
// { aborted: true } (audit state machines 13-12, nr. 5: a bridge scene cut off by a mission start stayed "playing"
// for the rest of the session, because only onDone cleared it). The queue is emptied first, so an onDone that
// starts a new talk does not get it dropped again.
export function stopTalk() {
  const open = [cur, ...queue].filter((q) => q && typeof q.onDone === 'function');
  queue = [];
  cur = null;
  show(null);
  for (const q of open) { try { q.onDone({ aborted: true }); } catch (e) { console.error('[storytalk] onDone', e); } }
}
// A loaded save is another moment in the story: the talk that was running stops, whoever started it (audit state machines 13-12, nr. 15).
onReset('load', 'verhaalpraat', () => stopTalk());

function nextLine(world) {
  cur.i++;
  if (cur.i >= cur.lines.length) {
    const done = cur.onDone;
    cur = null;
    show(null);
    if (done) done();
    return;
  }
  const l = cur.lines[cur.i];
  cur.t = 0;
  cur.quiet = false;
  const v = l.voice && !l.textOnly ? l.voice : null; // ook Rikus op de radio (29-11): die opname viel eerst weg
  // a recording that cannot play (muted, the channel is taken) leaves the line as text
  // één stem tegelijk: een nog klinkende vorige regel stopt eerst (bijvoorbeeld na een kapotte afkap-uitfade)
  if (cur.el) stopVoiceEl(cur.el);
  cur.fadeAt = null;
  cur.el = v ? playCallVoice(v.src) : null;
  const played = !!cur.el;
  // dialoogvorm (#1134): een regel met {ov}, {cut} of {pause} krijgt zijn eigen timing; zonder vorm blijft alles zoals het was
  const base = played ? Math.max(v.dur + TAIL, 1.4) : readingTime(l.text, getSettings().readingTime); // Leestijd ruim (Instellingen) rekt ook de autopraat op
  // een regel met opname krijgt geen overlap (ov: nooit twee stemmen tegelijk); een afkap (cut) laat de stem kort uitfaden
  const form = played ? playedForm(l.form) : l.form;
  const sch = form ? lineSchedule({ ...l, form }, base, LINE_GAP) : null;
  cur.until = sch ? sch.untilNextS : base + LINE_GAP;
  if (played) cur.fadeAt = cutFadeAt(form, base);
  noteSpoken(world, l.speaker);
  cur.shownLine = sch && sch.text !== l.text ? { ...l, text: sch.text } : l;
  show(cur.shownLine);
}

export function updateStoryTalk(dt, world) {
  if (typeof document === 'undefined') return;
  if (!cur && !queue.length) { if (shown) show(null); return; }
  // wait while something else has the screen or the phone
  const blocked = isCinematicActive() || isCallActive() || !!world.storyContact;
  if (talkHeld()) { if (cur) rewindHeldLine(cur, stopVoiceEl, LINE_GAP); if (shown) show(null); return; }
  if (cur) cur.rewound = false;
  if (blocked || world.paused || dt <= 0) { if (shown) show(null); return; }
  if (!cur) {
    cur = queue.shift();
    cur.t = 0;
    cur.until = cur.delay || 0;
    return;
  }
  const line = cur.shownLine || cur.lines[cur.i];
  if (cur.i >= 0 && !cur.quiet && shown !== line) show(line);
  cur.t += dt;
  if (cur.fadeAt != null && cur.t >= cur.fadeAt) { cur.fadeAt = null; if (cur.el) fadeStopVoiceEl(cur.el); }
  if (cur.t >= cur.until) nextLine(world);
}

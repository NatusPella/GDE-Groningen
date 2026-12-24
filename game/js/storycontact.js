// How Jelle Terpstra (and Durk & Douwe) reach Tammo and Tessa: every story
// contact is diegetic and voiced. story.js queues the `contact` entries of
// storyarc.js steps here; they play one at a time when the game is quiet
// (no cutscene, no pigeon, no respawn). Kinds (`via`):
//   call       incoming call: ringing phone, caller ID, then the voiced lines
//   voicemail  a missed call / pocket dial, played back as a voice message
//   live       a livestream on the phone screen (portrait, LIVE badge, chat)
//   post       a Kiekdoar post with a selfie, read out as a video
//   card       a handwritten card or note, read out in the writer's voice
//   scene      a 3D cutscene (missionstory.js playLivestream), inside the LIVE frame
//   radio      Radio Nachtstreek on the phone: a station sting, Rikus and his caller in
//              the broadcast band ("Bel Rikus" before a mission, the rubrieken after one)
// Lines: [who, text, { tag, clue, card }] with who a storyarc.js SPEAKERS key; card shows
// that CHARACTERS key's name card (namecard.js) with the line;
// a Frisian line gets its Dutch subtitle from subtitles.js (dualHtml). Voices come
// from the lines manifest (linevoice.js, "<name>|<text>"), recorded by
// scripts/tts_lines*.{mjs,py}; voicelines_collect.mjs lists these lines.

import { lineVoiceFor } from './linevoice.js';
import { isStale } from './validity.js';
import { playContactVoice as playBanterVoice, stopContactVoice as stopBanterVoice, pauseContactVoice as pauseBanterVoice, holdContactChannel, playPhoneRing, playClueSting } from './audio.js';
import { SPEAKERS } from './storyarc.js';
import { showNameCard } from './namecard.js';
import { isCallActive } from './phonefeed.js';
import { isCinematicActive } from './cinematics.js';
import { readingSeconds } from './world.js';
import { PORTRAITS } from './storycast.js';
import { getClockText } from './clocktext.js';
import { dualHtml, dutchFor } from './subtitles.js';
import { speakerHtml } from './speakers.js';
import { noteSpoken } from './characters.js';
import { registerNarrative, mayStart } from './narrative.js';
import { escapeHtml as esc } from './htmlescape.js';

let mission = null;
import('./missionstory.js').then((m) => { mission = m; }).catch(() => {});

export const CONTACT_NAMES = SPEAKERS;
const RING_S = 2.3;
const QUIET_S = 1.6;

const CHAT = [
  ['stadjer050', 'Wie is dit nou weer'], ['moi_uut_grunn', 'Moai?? Hier zeggen we moi'], ['kiekdeuse', 'Grunn > Fryslân'],
  ['fietsopdediep', 'Is dat een trekker met een limo erachter'], ['olle_grieze_fan', 'Zonnebril op. In het donker.'],
  ['hoornsediep', 'Die twee achter hem zijn echt groot'], ['zuiderpark4life', 'Moi uit Hoogkerk'], ['vismarktvincent', 'Kon minder'],
  ['kiekdoar_fan', 'Wie is W?'], ['oosterpoort_oma', 'Ik bel de pliesie. Of mijn kleinzoon.'], ['mem_terpstra', 'Jas aan, jonge.'],
];

let world = null;
let root = null;
let els = null;
let cardEl = null;
let liveEl = null;
const queue = [];
let cur = null;
let quietT = 0;

const nameOf = (k) => CONTACT_NAMES[k] || k;

function injectStyle() {
  if (document.getElementById('storycontact-style')) return;
  }

export function initStoryContact(w) {
  world = w;
  if (root) return;
  injectStyle();
  root = document.createElement('div');
  root.className = 'sc-phone';
  root.setAttribute('aria-live', 'polite');
  (document.getElementById('hud') || document.body).appendChild(root);
  window.addEventListener('resize', () => { if (cur && root.classList.contains('show')) fitPhone(cur.c); });
  cardEl = document.createElement('div');
  cardEl.id = 'sc-card';
  document.body.appendChild(cardEl);
  liveEl = document.createElement('div');
  liveEl.id = 'sc-live';
  registerNarrative('contact', { active: () => !!cur, pending: () => queue.length > 0 && !!world && ready(world) });
  liveEl.innerHTML = '<div class="sc-liveframe"><div class="sc-livebar"></div><div class="sc-chat"></div><div class="sc-hearts">&#9829;</div></div>';
  document.body.appendChild(liveEl);
}

// --- portraits: small pixel-art faces drawn on a canvas ---------------------------------

function paintPortrait(cv, key, mood = '', big = false) {
  const P = PORTRAITS[key] || PORTRAITS.jelle;
  const W = 32, H = big ? 48 : 32;
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const bg = mood === 'greide' ? '#7fb35a' : mood === 'night' ? '#141b2b' : key === 'rikus' ? '#2a1f3a' : key === 'jelle' || key === 'mem' ? '#2e5da8' : '#6b2a2f';
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  if (mood === 'greide') {
    g.fillStyle = '#9fd2f0'; g.fillRect(0, 0, W, H * 0.45);
    g.fillStyle = '#fff'; g.fillRect(24, 14, 7, 4); g.fillStyle = '#222'; g.fillRect(26, 14, 2, 2); g.fillRect(29, 16, 2, 2);
  }
  if (mood === 'limo') { g.fillStyle = '#0c0c0e'; g.fillRect(0, H - 22, W, 10); g.fillStyle = '#1e6b3a'; g.fillRect(0, H - 26, 8, 14); }
  const ox = 8, oy = big ? 12 : 6;
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(ox + x, oy + y, w, h); };
  const angry = mood === 'angry';
  // shoulders and top
  r(-6, 18, 28, 12, P.top);
  if (P.under) { r(6, 18, 4, 12, P.under); r(7, 18, 2, 4, P.scarf || P.under); }
  if (P.scarf) { r(3, 16, 10, 3, P.scarf); }
  // neck, face
  r(5, 14, 6, 4, P.skin);
  r(1, 2, 14, 14, angry ? '#e9a08a' : P.skin);
  // hair or beanie
  if (P.beanie) { r(0, -1, 16, 6, P.beanie); r(0, 4, 16, 1, '#00000033'); } else { r(0, 0, 16, 4, P.hair); r(0, 4, 2, 4, P.hair); r(12, -1, 5, 3, P.hair); }
  // eyes / sunglasses
  if (P.shades) { r(2, 7, 5, 3, '#101214'); r(9, 7, 5, 3, '#101214'); r(7, 8, 2, 1, '#101214'); r(3, 7, 1, 1, '#5a6a7a'); }
  else { r(4, 8, 2, 2, '#1d1d1d'); r(10, 8, 2, 2, '#1d1d1d'); }
  if (P.glasses && !P.shades) { r(2, 7, 5, 1, '#2a2622'); r(9, 7, 5, 1, '#2a2622'); r(2, 10, 5, 1, '#2a2622'); r(9, 10, 5, 1, '#2a2622'); r(7, 8, 2, 1, '#2a2622'); }
  // Rikus' studio headphones
  if (P.phones) { r(-1, -2, 18, 2, P.phones); r(-2, 5, 3, 6, P.phones); r(15, 5, 3, 6, P.phones); }
  if (angry) { r(2, 5, 5, 1, '#3a2a1a'); r(9, 5, 5, 1, '#3a2a1a'); r(3, 4, 2, 1, '#3a2a1a'); r(11, 4, 2, 1, '#3a2a1a'); }
  // mouth, moustache, beard
  if (P.beard) r(1, 11, 14, 5, P.hair);
  if (P.moustache) r(4, 11, 8, 2, P.hair);
  r(6, 13, 4, 1, angry ? '#7a1f1f' : mood === 'smug' ? '#8a4a3a' : '#7a3a2a');
  if (mood === 'smug') r(10, 12, 1, 1, '#7a3a2a');
  if (mood === 'wet') { g.fillStyle = '#9fd8ff'; for (const [x, y] of [[3, 3], [13, 6], [6, 1], [11, 12]]) g.fillRect(ox + x, oy + y, 1, 2); }
}

// --- the phone overlay -------------------------------------------------------------------

function renderPhone(c) {
  const who = c.from || 'jelle';
  const caller = c.caller || nameOf(who);
  const top = `<div class="sc-top"><span>${esc(world ? getClockText(world) || '' : '')}</span><span>Grunn Mobiel</span></div>`;
  let body;
  if (c.via === 'live') {
    body = `<div class="sc-livebar"><span class="sc-dot">LIVE</span><b>${esc(c.handle || 'JelleWâld')}</b><span style="margin-left:auto">&#128065; ${(c.viewers || 1953).toLocaleString('nl-NL')}</span></div>` +
      '<canvas class="sc-livecanvas"></canvas><div class="sc-chat"></div><div class="sc-bubble"></div>';
  } else if (c.via === 'post') {
    body = `<div class="sc-post"><div class="sc-posthead"><canvas></canvas><b>${esc(c.handle || 'JelleWâld')}</b><span style="margin-left:auto;color:var(--ds-c-licht-groen);font-size:13px">KIEKDOAR</span></div>` +
      `<canvas class="sc-postimg"></canvas><div class="sc-likes">&#9829; ${esc(c.likes || '4.012')} · ${esc(c.caption || 'video')}</div></div><div class="sc-bubble"></div>`;
  } else if (c.via === 'radio') {
    body = `<div class="sc-head"><div class="sc-state">Radio Nachtstreek · live</div><canvas class="sc-portrait"></canvas><div class="sc-name">${esc(c.caller ? 'Bel Rikus' : 'Nachtstreek')}</div>` +
      `<div class="sc-sub">${esc(c.caller || 'met Rikus')}</div></div>` +
      '<div class="sc-wave">' + '<i></i>'.repeat(14) + '</div><div class="sc-bubble"></div>';
  } else {
    const state = c.via === 'voicemail' ? 'Voicemail' : 'Inkomend gesprek';
    body = `<div class="sc-head"><div class="sc-state">${state}</div><canvas class="sc-portrait"></canvas><div class="sc-name">${esc(caller)}</div>` +
      `<div class="sc-sub">${esc(c.sub || (c.caller ? 'Nummer onbekend' : 'Mobiel'))}</div></div>` +
      '<div class="sc-wave">' + '<i></i>'.repeat(14) + '</div><div class="sc-bubble"></div>';
  }
  root.dataset.via = c.via;
  root.innerHTML = top + `<div class="sc-screen">${body}</div>`;
  els = {
    bubble: root.querySelector('.sc-bubble'), state: root.querySelector('.sc-state'), chat: root.querySelector('.sc-chat'),
    bars: [...root.querySelectorAll('.sc-wave i')], live: root.querySelector('.sc-livecanvas'),
  };
  const cv = root.querySelector('.sc-portrait, .sc-livecanvas, .sc-postimg');
  if (cv) paintPortrait(cv, who, c.mood || (c.via === 'live' ? 'limo' : ''), c.via !== 'call' && c.via !== 'voicemail' && c.via !== 'radio');
  const av = root.querySelector('.sc-posthead canvas');
  if (av) paintPortrait(av, who, 'smug');
}

// a caller behind an unknown number stays unknown in the subtitle too
function setBubble(line, c = null) {
  if (!els || !els.bubble) return;
  const who = line && (c && c.caller && c.via !== 'radio' && line[0] === c.from ? c.caller : nameOf(line[0]));
  els.bubble.innerHTML = line ? speakerHtml(who) + dualHtml(line[1]) : '';
  if (line) noteSpoken(world, who);
}

function showCard(c, line) {
  const signed = c.sign || (c.from === 'jelle' ? 'J.' : '');
  cardEl.innerHTML = `<div class="sc-cardkick">${esc(c.title || 'Een kaartje')}</div><div class="sc-cardtext">${dualHtml(line[1])}` +
    `</div>${signed ? `<div class="sc-sign">– ${esc(signed)}</div>` : ''}`;
  cardEl.classList.add('show');
}

export function showLiveFrame(on, { handle = 'JelleWâld', viewers = 1953 } = {}) {
  if (!liveEl) return;
  liveEl.classList.toggle('show', !!on);
  if (!on) { clearInterval(liveEl._chat); return; }
  liveEl.querySelector('.sc-livebar').innerHTML = `<span class="sc-dot">LIVE</span><b>${esc(handle)}</b><span style="margin-left:auto">&#128065; ${viewers.toLocaleString('nl-NL')}</span>`;
  const chat = liveEl.querySelector('.sc-chat');
  const shown = [];
  let k = Math.floor(Math.random() * CHAT.length);
  const tick = () => {
    shown.push(CHAT[k++ % CHAT.length]);
    if (shown.length > 4) shown.shift();
    chat.innerHTML = shown.map(([u, t]) => `<div><b>${esc(u)}</b>${esc(t)}</div>`).join('');
  };
  tick();
  clearInterval(liveEl._chat);
  liveEl._chat = setInterval(tick, 1700);
}

// --- queue and playback --------------------------------------------------------------

export function queueStoryContact(c) {
  if (c && c.lines && c.lines.length) queue.push(c);
}

export function isStoryContactActive() {
  return !!cur;
}

// Who is on the story phone right now (the Berichten thread it lands in), or null.
export function storyContactCaller() {
  return cur ? callerOf(cur.c) : null;
}
const callerOf = (c) => (c.via === 'radio' ? 'Rikus' : c.caller || nameOf(c.from || 'jelle'));

function lineTime(line) {
  const v = lineVoiceFor(nameOf(line[0]), line[1]);
  return { v, dur: v ? v.dur + 0.45 : Math.max(2.4, readingSeconds(line[1]) * 0.8) };
}

function logHistory(c) {
  if (!world) return;
  const kind = { call: 'belde', voicemail: 'sprak in', live: 'was live', post: 'op Kiekdoar', card: 'liet een kaartje achter', scene: 'was live', radio: 'op Nachtstreek' }[c.via] || '';
  const text = c.lines.map((l) => dutchFor(l[1]) || l[1]).join(' ');
  const h = world.phoneHistory || (world.phoneHistory = []);
  const by = callerOf(c);
  // quiet: the contact makes its own sound (ring, radio sting, card); the
  // phone's buzz on top of it was a stray beep
  h.unshift({ text: `${by} ${kind}: ${text}`, at: getClockText(world) || '', from: by, body: kind ? `${kind[0].toUpperCase()}${kind.slice(1)}: ${text}` : text, quiet: true });
  if (h.length > 30) h.length = 30;
}

function ready(w) {
  return document.body.classList.contains('game-started') && !isCinematicActive() && !w.pigeonMode && !w.heliRun && !w.pendingRespawn && !w.paused && !isCallActive();
}

// narrative.js: one story item at a time, a beat after a cutscene
function canPlay(w) {
  return ready(w) && mayStart('contact');
}

function start(c) {
  cur = { c, i: -1, t: 0, phase: 'ring', until: 0 };
  world.storyContact = true;
  stopBanterVoice();
  logHistory(c);
  if (c.via === 'scene') {
    cur.phase = 'scene';
    const ok = mission && mission.playLivestream(world, { lines: c.lines, handle: c.handle, viewers: c.viewers, onDone: () => finish() });
    if (!ok) { c.via = 'live'; cur.phase = 'ring'; } else return;
  }
  if (c.via === 'card') { cur.phase = 'talk'; next(); return; }
  renderPhone(c);
  fitPhone(c);
  root.classList.add('show');
  if (c.via === 'call' || c.via === 'voicemail') { root.classList.add('ring'); playPhoneRing(2); cur.until = RING_S; } else if (c.via === 'radio') { cur.until = 1.6; } else { cur.until = 0.9; playPhoneRing(1); }
}

function next() {
  const c = cur.c;
  cur.i++;
  const line = c.lines[cur.i];
  if (!line) { finish(); return; }
  const { v, dur } = lineTime(line);
  cur.t = 0;
  cur.until = dur;
  if (v) playBanterVoice(v.src, { radio: c.via === 'radio' });
  if (line[2] && line[2].clue) playClueSting();
  if (line[2] && line[2].card) showNameCard(line[2].card);
  if (c.via === 'card') showCard(c, line);
  else { setBubble(line, c); if (root.scrollHeight > root.clientHeight + 1) fitPhone(c); }
}

// Full phone under the top-right column; without the room the portrait goes,
// then it steps aside to the left of the column (clear of the minimap). One
// layout for the whole call, so it does not jump between lines.
const FITS = [[], ['compact'], ['aside'], ['aside', 'compact']];
function fitPhone(c) {
  if (!root) return;
  const bubble = els && els.bubble;
  const before = bubble ? bubble.innerHTML : '';
  const texts = bubble ? c.lines.map((l) => speakerHtml(nameOf(l[0])) + dualHtml(l[1])) : [''];
  let fit = FITS[FITS.length - 1];
  for (const cls of FITS) {
    root.classList.remove('compact', 'aside');
    root.classList.add(...cls);
    if (texts.every((t) => { if (bubble) bubble.innerHTML = t; return root.scrollHeight <= root.clientHeight + 1; })) { fit = cls; break; }
  }
  root.classList.remove('compact', 'aside');
  root.classList.add(...fit);
  if (bubble) bubble.innerHTML = before;
}

function finish() {
  if (!cur) return;
  const c = cur.c;
  cur = null;
  holdContactChannel(false);
  if (world) world.storyContact = false;
  if (root) root.classList.remove('show', 'ring');
  if (cardEl) cardEl.classList.remove('show');
  if (c && c.onDone) c.onDone();
}

export function updateStoryContact(dt, w) {
  world = w;
  if (!root) initStoryContact(w);
  if (!cur) {
    // refs #171: a contact that no longer applies is dropped and only logged in the history
    while (queue.length && isStale(queue[0])) logHistory(queue.shift());
    if (!queue.length || !canPlay(w)) { quietT = 0; return; }
    if ((quietT += dt) < QUIET_S) return;
    quietT = 0;
    // one talking channel (speech.js): the contact holds it like a call
    if (!holdContactChannel(true, () => !!cur)) return;
    start(queue.shift());
    return;
  }
  if (cur.phase === 'scene') return;
  // the pause menu or a pausing cutscene holds the call (the card hides meanwhile)
  if (!!w.paused !== !!cur.held) { cur.held = !!w.paused; pauseBanterVoice(cur.held); }
  if (cardEl && cur.c.via === 'card' && cur.i >= 0) cardEl.classList.toggle('show', !w.paused);
  if (w.paused) return;
  // a cutscene or a respawn cuts the line; the rest of it plays again later
  // (a "Bel Rikus" stays cut once its mission has started: it was its opening)
  if (isCinematicActive() || w.pendingRespawn) {
    const c = cur.c, from = Math.max(0, cur.i);
    const missionOn = !!(w.mission && w.mission.phase === 'active');
    stopBanterVoice();
    if (c.via !== 'scene' && from < c.lines.length && !(c.on === 'lead' && missionOn)) {
      queue.unshift({ ...c, lines: c.lines.slice(from) });
      cur.c = { ...c, onDone: null };
    }
    finish();
    return;
  }
  cur.t += dt;
  if (els && els.bars.length && cur.phase === 'talk') els.bars.forEach((b, k) => { b.style.height = `${4 + Math.abs(Math.sin(cur.t * 9 + k * 1.7)) * 16}px`; });
  if (cur.phase === 'ring') {
    if (cur.t < cur.until) return;
    cur.phase = 'talk';
    root.classList.remove('ring');
    if (els.state && cur.c.via !== 'radio') els.state.textContent = cur.c.via === 'voicemail' ? 'Voicemail · afspelen' : 'Verbonden';
    if (els.chat) {
      const lines = [...CHAT].sort(() => Math.random() - 0.5).slice(0, 3);
      els.chat.innerHTML = lines.map(([u, t]) => `<div><b>${esc(u)}</b>${esc(t)}</div>`).join('');
    }
    next();
    return;
  }
  if (cur.t >= cur.until) next();
}

// the story test fast-forwards contacts like it skips cutscenes: the current one ends at once (its onDone runs)
export function skipStoryContact() {
  if (!cur || cur.phase === 'scene') return false;
  stopBanterVoice();
  finish();
  return true;
}

if (typeof window !== 'undefined') window.__storyContact = { queue: queueStoryContact, state: () => cur && { via: cur.c.via, i: cur.i, phase: cur.phase }, pending: () => queue.length, skip: skipStoryContact };

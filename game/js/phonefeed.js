import { icoon } from './icons.js';
import { dualHtml, dutchFor } from './subtitles.js';
import { phoneCard, splitNewsCard, trimWords, WORD_BUDGET, newsFullText } from './hudtext.js';
import { isStale } from './validity.js';
import { paintSpeaker, displayName } from './speakers.js';
import { noteSpoken } from './characters.js';
import { getClockText } from './clocktext.js';
import { readingSeconds } from './world.js';
import { lineVoiceFor } from './linevoice.js';
import { playCallVoice, playPhoneRing, playSmsVoice, playPhonePing } from './audio.js';
import { haakUi } from './sfx/haken.js';
import { smsVoiceFor, smsKind } from './smsvoice.js';
import { mayVoiceText, noteVoiceText } from './attention.js';
import { hold as holdChannel, release as releaseChannel } from './speech.js';
import { registerNarrative, mayStart, noteToast, heldBack } from './narrative.js';
import { zones, P1, P2, hudNow } from './hudrules.js';
import { appForNote, senderForNote, senderOf, appNaam, newsHidden } from './phoneapp.js';
import { opschuiven } from './microinteractions.js';
import { toClass } from './noticetiming.js'; // 6 / 9 / 10 s, zoals alle meldingen
import { enqueueNotice, noticeQueue } from './notifyqueue.js'; // de volgende tekst loopt via de ene meldingenwachtrij (22-11)
import { adjustRemaining } from './melding.js'; // het aflopende balkje loopt mee als de stem de tijd rekt
import { escapeHtml as esc } from './htmlescape.js';
import { getSettings } from './settings.js';
import { createFreeplayQueue, offerFreeplay, stepFreeplay, isFreeplayItem, actionReason, freeplayWait } from './freeplayphone.js'; // G41: vrij spel
import { playerBusy } from './busy.js';
import { hoofdspeler } from './players.js';

// The folded phone (the Pixie Vouw 11's cover screen) on the HUD, bottom
// left above the street name: notification cards and incoming calls. Both slide up out of the bottom like a phone
// being raised; Telefoon › Berichten in the pause menu (phone.js) keeps the history.
//
// Notifications: notifyPhone(world, { from, app, title, text, duration }),
// or push { from, text, duration } onto world.phoneNotifications (the old
// way, still read every frame). One card is up at a time (attention budget); a
// card whose text the HUD just showed as a card is only written to the history. A card pings and
// is read aloud in the sender's voice (smsvoice.js; `say` = the fixed line
// for a text with numbers or names, `voiced: true` = already spoken); the
// card stays up until the voice is done. `silent: true` (the new story's app texts) is only shown and pinged, never read aloud.
//
// Calls: startCall(world, { from, lines: [{ speaker, text, sub }], live,
// onEnd, voice }) rings, then plays line by line: each line is voiced from
// the lines manifest ("<speaker>|<text>", or voice(speaker, text) -> { src })
// on the speech.js 'call' class, which holds the channel for the whole call
// (car banter stops, reactions and bubbles wait, a story scene ends the call).
// Unvoiced lines stay up for their reading time. `sub` is a second subtitle
// line (the Dutch for a Frisian or Gronings line). `live: true` makes it a
// Kiekdoar livestream card instead of a call. Calls queue (one at a time) and
// wait while a cutscene hides the HUD. The finished call lands in the
// Kiekdoar history.

const HOLD_MIN = 6;
// attention budget: one phone card at a time; the rest waits on the counter
const HOLD_BUSY = 4.5;
const RING_TIME = 1.6;
const LINE_GAP = 0.35;
const HANGUP_TIME = 1.1;
const CALL_WAIT_MAX = 90;
const VOICE_DELAY = 0.45;
const VOICE_TAIL = 1.2;
// Betekenisnamen (icons.js, Phosphor): het appje bovenaan een belletje of bericht.
const APP_ICON = { sikkom: 'bel', bericht: 'bericht', geld: 'geld', bel: 'telefoon', live: 'wifi' };

let root = null;
let stack = null;
let callEl = null;
let world = null;
let cards = [];
let calls = [];
let call = null;
let notes = [];
let nextCallId = 1;
// G41 (besluit eigenaar 11-12): telefoontjes en appjes van vrij spel wachten in de ene rij van freeplayphone.js
let freeplay = createFreeplayQueue();

const icon = (k) => icoon(APP_ICON[k] || APP_ICON.bericht);
const initials = (name) => String(name).replace(/\(.*\)/, '').trim().split(/\s+/).map((s) => s[0]).slice(0, 2).join('').toUpperCase();
const clockNow = (w) => getClockText(w) || new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

function injectStyle() {
  if (document.getElementById('phonefeed-style')) return;
  const link = document.createElement('link');
  link.id = 'phonefeed-style';
  link.rel = 'stylesheet';
  link.href = new URL('./phonefeed.css', import.meta.url).href;
  document.head.appendChild(link);
}

export function initPhoneFeed(w) {
  world = w;
  if (!w.phoneNotifications) w.phoneNotifications = [];
  if (!w.phoneHistory) w.phoneHistory = [];
  injectStyle();
  root = document.getElementById('hud');
  stack = document.createElement('div');
  stack.className = 'phonefeed';
  stack.setAttribute('aria-live', 'polite');
  root.appendChild(stack);
  cards = [];
  calls = [];
  call = null;
  notes = [];
  freeplay = createFreeplayQueue();
  registerNarrative('call', { active: () => !!call, pending: () => calls.length > 0 });
  registerNarrative('text', {
    active: () => cards.some((c) => c.story && !c.leaving),
    pending: () => notes.some((n) => n.story) || (world && world.phoneNotifications || []).some((n) => n.story),
  });
  if (typeof window !== 'undefined') {
    window.__phonefeed = { notify: (spec) => notifyPhone(world, spec), call: (spec) => startCall(world, spec), hangUp, state: () => ({ cards: cards.length, call: call && { from: call.from, phase: call.phase, i: call.i }, queued: calls.length, vrijSpel: freeplay.items.length, vrijSpelOver: world ? freeplayWait(freeplay, world.time) : null, actie: world ? actionNow(world) : '' }) };
  }
}

// --- notifications -------------------------------------------------------------------------

// "KIEKDOAR MELDT: onrust in Grunn, politie op pad" -> app Kiekdoar, headline
// "Onrust in Grunn", body "politie op pad". De app komt uit de afzender of uit wat de melder
// meegeeft (#603), nooit uit een €-teken in de tekst: een winkelbericht met een bedrag erin
// hoort geen Bank-icoon te krijgen.
function parse(n) {
  let text = String(n.text || '').trim();
  let from = n.from || '';
  const m = /^KIEKDOAR( MELDT)?:\s*/i.exec(text);
  if (m) { text = text.slice(m[0].length); from = from || 'Kiekdoar'; }
  const app = appForNote({ app: n.app || '', from, text: n.text || '' });
  from = senderForNote({ app, from, text: n.text || '' });
  let title = n.title || '';
  let body = text;
  if (!title && app === 'sikkom') {
    // Eerst de eerste zin als kop, dan pas een komma/streepje/dubbele punt; anders bleef
    // "Kiezelweek! Groepjes ... Rustig rijden." één lange titel en kapte de kaart hem
    // midden in de zin af (#643). De nieuwsteksten zijn zo ook zonder afkapping te lezen.
    const c = splitNewsCard(text);
    title = c.title;
    body = c.body;
    title = title[0].toUpperCase() + title.slice(1);
  }
  // #643: één telefoonkaart met een gemeten woordbudget (ook bij dynamische tekst)
  // nieuws (Kiekdoar) krijgt ruimte voor de hele regel: een kaart die midden in een zin stopt leest als een fout
  const kaart = phoneCard(title, body, app === 'sikkom' ? WORD_BUDGET.news : WORD_BUDGET.phone);
  return { from, app, title: kaart.title, body: kaart.body, over: kaart.over, volledig: newsFullText(n.text) };
}

export function notifyPhone(w, spec) {
  // een melding zonder tekst heeft niets om te tonen: geen globale foutmelding bij de speler (oogtest 20-11)
  if (!spec || typeof spec.text !== 'string' || !spec.text.trim()) return;
  if (!w.phoneNotifications) w.phoneNotifications = [];
  w.phoneNotifications.push(spec);
}

// History entries: { text, at, from, body, read } (phone.js Berichten groups them by `from`).
function remember(w, text, from = '', body = '', read = false) {
  if (!w.phoneHistory) w.phoneHistory = [];
  w.phoneHistory.unshift({ text, at: clockNow(w), ...(from ? { from, body: body || text } : {}), read });
  if (w.phoneHistory.length > 40) w.phoneHistory.length = 40;
}

// the HUD card just said it (a mission requirement is sent to both)
function alreadyShown(w, text) {
  return (w.messages || []).some((m) => m.text && m.text.length > 12 && text.includes(m.text) && m.until - w.time > 1);
}

// één keer de naam en één keer de app: heet de afzender net als de app (Kiekdoar), dan staat de naam er maar één keer
export const naamGelijk = (p) => !!p.from && String(p.from).trim().toLowerCase() === String(appNaam(p.app)).trim().toLowerCase();

function showNote(w, n) {
  const p = parse(n);
  const full = [p.title, p.body].filter(Boolean).join(': ');
  remember(w, p.from && p.from !== 'Kiekdoar' ? `${p.from}: ${n.text}` : n.text, p.from || 'Kiekdoar', p.from === 'Kiekdoar' ? p.volledig : n.text); // #1012: de geschiedenis bewaart de volle tekst, niet de ingekorte kaart
  noticeFrom(p.from || 'Kiekdoar');
  if (alreadyShown(w, n.text)) return;
  // besluit eigenaar 11-12 (#995): nieuws (de Kiekdoar-app) staat alleen in de geschiedenis, tenzij Nieuws in beeld aan staat; verhaal blijft een kaart
  if (newsHidden(p, n, getSettings())) return;
  const el = document.createElement('div');
  el.className = 'pf-card ds-zeef ds-z-kaart ds-mi-in ds-melding';
  el.dataset.app = p.app;
  // #645: een dynamische kaart (naam, bedrag, missietitel) blijft op het kaartbudget
  const cap = p.app === 'sikkom' ? WORD_BUDGET.news : WORD_BUDGET.cardBody;
  const titel = trimWords(p.title, cap), lichaam = trimWords(p.body, cap);
  el.innerHTML =
    `<div class="pf-head ds-z-kaart__kop"><span class="pf-app">${icon(p.app)}</span><span class="pf-from ds-z-kaart__titel">${naamGelijk(p) ? '' : `<small class="pf-appnaam">${esc(appNaam(p.app))}</small>`}${esc(displayName(p.from))}</span><span class="pf-more ds-z-chip" hidden></span><span class="pf-time">${esc(clockNow(w))}</span></div>` +
    (titel ? `<div class="pf-title">${dualHtml(titel)}</div>` : '') +
    (lichaam ? `<div class="pf-body ds-z-kaart__tekst">${dualHtml(lichaam)}</div>` : '') +
    '<i class="ds-melding__tijd" aria-hidden="true"></i>';
  stack.appendChild(el);
  void el.offsetWidth;
  el.classList.add('on');
  const secs = toClass(Math.max(HOLD_MIN, (n.duration || 0) + 1, readingSeconds(full) * 1.4));
  el.style.setProperty('--ds-melding-duur', `${secs}s`);
  const c = { el, left: secs, secs, voice: null, speaking: false, t: 0, story: !!n.story, note: n };
  if (!n.voiced && !n.silent) {
    const v = smsVoiceFor(n, lineVoiceFor);
    const kind = v && (n.story ? 'story' : smsKind(v.speaker));
    if (v && mayVoiceText(kind)) { c.voice = v; noteVoiceText(kind); }
  }
  if (!n.voiced && !haakUi('phone_message')) playPhonePing();   // SFX ronde 6: de sms-tik is een opname, de synth blijft de terugval
  cards.push(c);
}

// the card's voice starts once the channel is free, while the card is up
function voiceCard(c) {
  if (!c.voice || c.leaving || c.t < VOICE_DELAY) return;
  const v = c.voice;
  // the card's clock stops while it talks, then runs out its reading time
  const r = playSmsVoice(v.src, v.dur, () => { c.speaking = false; });
  if (r === 'wait') return;
  c.voice = null;
  if (r !== 'play') return;
  c.speaking = true;
  c.left = Math.max(c.left, VOICE_TAIL);
  adjustRemaining(c.el, c.left + (v.dur || 3)); // de klok staat stil terwijl hij praat, daarna loopt de rest
}

// "+2": how many more notifications wait behind the one that is up
function syncCounter() {
  const up = cards.find((c) => !c.leaving);
  if (!up) return;
  const more = up.el.querySelector('.pf-more');
  more.hidden = !notes.length;
  more.textContent = notes.length ? `+${notes.length}` : '';
  // a waiting queue shortens the card that is up (but it stays readable)
  if (notes.length && !up.speaking && !up.voice && up.secs - up.left > HOLD_BUSY) up.left = Math.min(up.left, 0.01);
}

// F3c (#1485): een missie begint met een schoon scherm: de verhaaltekst van daarvoor (de Kletsmaar-melding "laatste dozen" van de
// verhuizing stond nog seconden over het begin van M01) gaat weg. Hij staat al in de geschiedenis (showNote); een tekst in de rij blijft.
export function dropStoryCards() {
  let n = 0;
  for (const c of cards) if (c.story && !c.leaving) { dropCard(c); n++; }
  return n;
}

function dropCard(c) {
  if (c.leaving) return;
  c.leaving = true;
  c.left = 0.5;
  notice.until = performance.now() + NOTICE_HOLD_MS;
  c.el.classList.remove('on');
  c.el.classList.add('out');
}

// --- calls ---------------------------------------------------------------------------------

export function startCall(w, spec) {
  const c = { id: nextCallId++, from: spec.from || 'Onbekend', lines: (spec.lines || []).filter((l) => l && l.text), live: !!spec.live, onEnd: spec.onEnd || null, voice: spec.voice || null, at: w.time };
  if (!c.lines.length) return 0;
  // G41: een telefoontje van vrij spel wacht in de rij (rustig, hooguit eens per paar minuten); een verhaal- of minigamegesprek niet
  if (isFreeplayItem(spec)) { for (const d of offerFreeplay(freeplay, c, 'call', w.time)) dropFreeplay(w, d); return c.id; }
  calls.push(c);
  return c.id;
}

export const isCallActive = () => !!call;

// The sender of the call or card that is (or just was) on screen: Esc then opens the
// unfolded phone on that thread (pausemenu.js, #151).
const NOTICE_HOLD_MS = 2500;
// #603: de kaart is na een paar seconden weg, maar de afzender blijft nog een halve minuut
// onthouden zolang er iets ongelezen staat: zo opent Esc alsnog het bericht in plaats van meteen
// het menu op Overzicht. Daarna is de inbox onder Verhaal > Personages de vaste plek.
const NOTICE_LONG_MS = 30000;
let notice = { from: '', until: 0 };
let longNotice = { from: '', until: 0 };
function noticeFrom(from) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  notice = { from, until: now + NOTICE_HOLD_MS + 1500 };
  longNotice = { from, until: now + NOTICE_LONG_MS };
}
// Wie er net een bericht of gesprek stuurde, zolang dat nog op het scherm staat (of net weg is);
// '' als er niets ligt. pausemenu.js opent daarmee de telefoon op dat gesprek (#151).
function noticeThread(now = typeof performance !== 'undefined' ? performance.now() : 0) {
  return now < notice.until ? notice.from : '';
}
function hasUnreadFrom(from) {
  return ((world && world.phoneHistory) || []).some((e) => !e.read && senderOf(e) === from);
}
// Eén keer: de Escape die de telefoon opent, verbruikt de melding, zodat een tweede Escape gewoon
// het menu op Overzicht opent. Is de kaart al weg maar staat het bericht nog ongelezen, dan opent
// Escape alsnog die afzender (#603).
export function takeNoticeThread(now = typeof performance !== 'undefined' ? performance.now() : 0) {
  const t = noticeThread(now);
  if (t) { notice = { from: '', until: 0 }; return t; }
  if (now < longNotice.until && hasUnreadFrom(longNotice.from)) {
    const from = longNotice.from;
    longNotice = { from: '', until: 0 };
    return from;
  }
  return '';
}

function hangUp() {
  if (!call) return;
  finishCall(true);
}

function callHtml(c) {
  const state = c.live ? '<span class="pf-live ds-z-chip ds-z-chip--probleem">Live</span>' : `<span class="pf-state ds-z-chip ds-z-chip--uit">${c.phase === 'ring' ? 'Belt je' : c.phase === 'end' ? 'Opgehangen' : '<i class="pf-dot"></i><b class="pf-clock">0:00</b>'}</span>`;
  return `<div class="pf-call-head"><span class="pf-avatar">${esc(initials(displayName(c.from)))}</span>` +
    `<span class="pf-callwho"><small>${esc(appNaam(c.live ? 'live' : 'bel'))}</small><b>${esc(displayName(c.from))}</b></span>${state}</div>` +
    '<div class="pf-line"><span class="pf-speaker"></span><span class="pf-say"></span><span class="pf-sub"></span></div>';
}

function beginCall(w, c) {
  call = c;
  c.phase = 'ring';
  c.t = 0;
  c.i = -1;
  holdChannel('call', 'call', () => { if (call === c) finishCall(true); }, { alive: () => call === c });
  callEl = document.createElement('div');
  callEl.className = 'pf-callcard ds-zeef ds-z-kaart' + (c.live ? ' live' : '');
  callEl.innerHTML = callHtml(c);
  stack.appendChild(callEl);
  void callEl.offsetWidth;
  callEl.classList.add('on', 'ringing');
  playPhoneRing(c.live ? 1 : 2);
  document.body.classList.add('hud-call-on');
  for (const k of cards) dropCard(k);
}

function showLine(c) {
  const l = c.lines[c.i];
  const sp = callEl.querySelector('.pf-speaker');
  // de naam staat al in de kop: het label vóór de regel komt er alleen bij als er meer sprekers in het gesprek zijn
  const meerdere = new Set(c.lines.map((x) => x.speaker || c.from)).size > 1;
  paintSpeaker(sp, meerdere ? (l.speaker || c.from) : '');
  noteSpoken(world, l.speaker || c.from);
  callEl.querySelector('.pf-say').textContent = l.text;
  // the Dutch under a Frisian/Gronings line (subtitles.js), unless given
  callEl.querySelector('.pf-sub').textContent = l.sub || dutchFor(l.text) || '';
  const line = callEl.querySelector('.pf-line');
  line.classList.remove('new');
  void line.offsetWidth;
  line.classList.add('new');
}

function nextLine(c) {
  c.i++;
  if (c.i >= c.lines.length) { finishCall(false); return; }
  const l = c.lines[c.i];
  showLine(c);
  const v = (c.voice && c.voice(l.speaker || c.from, l.text)) || lineVoiceFor(l.speaker || c.from, l.text);
  const read = Math.max(2.2, readingSeconds(l.text + ' ' + (l.sub || '')) * 0.85);
  c.lineT = 0;
  c.lineLen = read;
  c.voiced = false;
  if (v && playCallVoice(v.src, () => { if (call === c && c.i === c.lines.indexOf(l)) c.lineLen = Math.min(c.lineLen, c.lineT + LINE_GAP); })) {
    c.voiced = true;
    c.lineLen = Math.max((v.dur || 3) + 1.5, 2);
  }
}

function finishCall(cut) {
  const c = call;
  if (!c || c.phase === 'end') return;
  const said = c.lines.slice(0, cut ? Math.max(0, c.i + 1) : c.lines.length);
  // #603: één regel per uitspraak in de geschiedenis, niet één blok. Zo is een gesprek later
  // regel voor regel terug te lezen bij het personage. Wat je live hoorde geldt als gelezen.
  for (const l of said) {
    const who = l.speaker || c.from;
    remember(world, `${c.live ? 'Live' : 'Gesprek'} · ${who}: ${l.text}`, c.from, who === c.from ? l.text : `${who}: ${l.text}`, true);
  }
  noticeFrom(c.from);
  c.phase = 'end';
  c.t = 0;
  const st = callEl.querySelector('.pf-state');
  if (st) st.textContent = 'Opgehangen';
  callEl.classList.add('ended');
  document.body.classList.remove('hud-call-on');
  releaseChannel('call');
  if (c.onEnd) try { c.onEnd({ cut }); } catch (e) { /* ignore */ }
}

function updateCall(dt, w, visible) {
  if (!call) {
    calls = calls.filter((c) => w.time - c.at < CALL_WAIT_MAX);
    if (calls.length && visible && !w.storyContact && mayStart('call') && holdChannel('call', 'call')) beginCall(w, calls.shift());
    return;
  }
  const c = call;
  c.t += dt;
  if (c.phase === 'ring') {
    if (c.t >= (c.live ? 0.8 : RING_TIME)) { c.phase = 'talk'; c.t = 0; callEl.classList.remove('ringing'); callEl.innerHTML = callHtml(c); nextLine(c); }
    return;
  }
  if (c.phase === 'talk') {
    const clock = callEl.querySelector('.pf-clock');
    if (clock) { const s = Math.floor(c.t); const txt = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; if (clock.textContent !== txt) clock.textContent = txt; }
    c.lineT += dt;
    if (c.lineT >= c.lineLen) nextLine(c);
    return;
  }
  if (c.t >= HANGUP_TIME) {
    const el = callEl;
    el.classList.remove('on');
    el.classList.add('out');
    setTimeout(() => el.remove(), 500);
    callEl = null;
    call = null;
  }
}

// --- vrij spel (G41) -----------------------------------------------------------------------

// De actie van dit moment voor de vrij-spelrij: sterren, een missie, bijbaan, minigame, film of respawn (busy.js), of hard rijden.
function actionNow(w) {
  const p = hoofdspeler(w), v = p && p.inVehicle;
  const b = playerBusy(w);
  return actionReason({ busy: b.busy, busyWhy: b.why, wanted: w.wanted, speed: v ? v.speed : 0, paused: w.paused });
}

// Een wachtende die te lang wachtte of uit de rij viel: ongelezen in de berichten, niets gaat verloren.
function dropFreeplay(w, e) {
  if (!e || !w) return;
  if (e.kind === 'call') { const c = e.item; remember(w, `${c.from} belde: ${c.lines.map((l) => l.text).join(' ')}`, c.from, c.lines.map((l) => l.text).join(' ')); return; }
  const n = e.item;
  remember(w, n.from ? `${n.from}: ${n.text}` : n.text, n.from || '', n.text);
}

function updateFreeplay(dt, w) {
  const r = stepFreeplay(freeplay, dt, w.time, actionNow(w));
  for (const e of r.expired) dropFreeplay(w, e);
  const e = r.release;
  if (!e) return;
  if (e.kind === 'call') { e.item.at = w.time; calls.push(e.item); } else notes.push(e.item);
}

// --- per frame -----------------------------------------------------------------------------

function hudVisible() {
  const b = document.body.classList;
  return b.contains('game-started') && !b.contains('cine-hide-hud');
}

export function updatePhoneFeed(dt, w) {
  if (!stack) return;
  world = w;
  if (!w.phoneNotifications) w.phoneNotifications = [];
  const visible = hudVisible();
  // a card that is up steps aside for a cutscene, a story call or a subtitle, and waits (narrative.js)
  const held = !call && heldBack();
  stack.classList.toggle('pf-held', held);
  stack.classList.toggle('pf-pauze', !(visible && !w.paused && !held)); // het balkje staat stil zolang de klok van de kaart stilstaat
  if (visible && !w.paused && !held) {
    while (w.phoneNotifications.length) {
      const n = w.phoneNotifications.shift();
      // G41: een appje van vrij spel wacht in de ene rij (freeplayphone.js); verhaal en wat bij de handeling hoort gaat door
      if (isFreeplayItem(n)) { if (n && typeof n.text === 'string' && n.text.trim()) for (const d of offerFreeplay(freeplay, n, 'note', w.time)) dropFreeplay(w, d); continue; }
      // story texts go ahead of the news and app texts that wait
      const at = n.story ? notes.findIndex((q) => !q.story) : -1;
      if (at >= 0) notes.splice(at, 0, n); else notes.push(n);
    }
    // refs #171: a text that no longer applies (the step or mission moved on, too late) is not shown, only logged
    for (let i = notes.length - 1; i >= 0; i--) {
      if (!isStale(notes[i])) continue;
      const [n] = notes.splice(i, 1);
      remember(w, n.from ? `${n.from}: ${n.text}` : n.text, n.from || '', n.text);
    }
    while (notes.length > 6) {
      const i = notes.findIndex((q) => !q.story);
      const [n] = notes.splice(i >= 0 ? i : 0, 1);
      remember(w, n.from ? `${n.from}: ${n.text}` : n.text, n.from || '', n.text); // de afzender blijft, anders staat het bericht onder Kiekdoar
    }
    // narrative.js: not over a cutscene or a story call, a beat apart, story texts after their "Bel Rikus"
    // 22-11: de volgende tekst loopt via de ene meldingenwachtrij (notifyqueue.js): een tegelijk, nooit tijdens laden of film
    if (notes.length && !noticeQueue.hasSurface('phone')) {
      enqueueNotice('phone', {
        key: 'phone-next',
        surface: 'phone',
        text: notes[0].text,
        prio: notes[0].story ? 6 : undefined,
        duration: 6,
        maxHold: 90,
        ready: () => !call && notes.length > 0 && zones.free('A', 'phone') && !(hudNow.busy && !notes[0].story) && mayStart(notes[0].story ? 'text' : 'phone') && hudVisible() && !(world && world.paused),
        show: () => { if (notes.length && world) { noteToast(); showNote(world, notes.shift()); } },
        until: () => !cards.some((c) => !c.leaving),
        cut: () => { for (const c of cards.filter((k) => !k.leaving)) dropCard(c); },
      });
    }
    syncCounter();
    // F3c (#1485): een verhaaltekst die op het scherm staat en niet meer klopt (de stap is voorbij) gaat weg, net als een tekst in de rij
    for (const c of cards) if (c.story && !c.leaving && !c.speaking && isStale(c.note)) dropCard(c);
    for (const c of cards) { c.t += dt; voiceCard(c); if (c.speaking && c.t > 40) c.speaking = false; if (!c.speaking) c.left -= dt; }
    for (const c of cards.filter((k) => k.left <= 0)) {
      if (!c.leaving) dropCard(c);
      else { opschuiven(c.el.parentNode, () => c.el.remove()); cards.splice(cards.indexOf(c), 1); }
    }
  }
  if (!w.paused) updateFreeplay(dt, w);
  if (!w.paused) updateCall(dt, w, visible);
  // zone A is one card at a time: a call or text holds it, hudcards.js waits
  if (call || cards.length) zones.occupy('A', 'phone', call ? P1 : P2); else zones.vacate('A', 'phone');
}

// The zenderkaart (kwaliteitsronde 0.70, F3q; owner: "de radiozender in beeld en switchen met N voelt nog niet zo premium"): the
// pure rules, node-safe (no DOM, no audio, no storage). When the player changes the channel himself (N, Shift+N, Alt+N, the wheel) a
// card shows AT ONCE in zone E with the channel's emblem (channelemblems.js), its name, frequency and genre, what plays now, and a
// small frequency dial whose needle slides to the new channel. Tapping on quickly updates the same card (no new card per tap), the
// DJ's ident only comes when the player stays on a channel, and in Samen spelen the driver's choice only goes over the net once he
// stops tapping (radiogroup.js rate limit). radiocardui.js draws it, radio.js drives it, scripts/radiocard_test.mjs checks it.
import { channelById, CHANNELS } from './radiochannels.js';
import { OFF_EMBLEM } from './channelemblems.js';

export const CARD_SHOW_S = 4.5;        // the card stays this long after the last change
export const CARD_TITLE_EXTRA_S = 2.5; // a title that arrives late (the record started) keeps the card up at least this much longer
export const IDENT_SETTLE_S = 1.1;     // the DJ ident waits until the player stays on a channel this long (no ident per tap)
export const SHARE_SETTLE_S = 1.6;     // Samen spelen: the driver's choice is sent once he stops tapping (>= radiogroup.js TUNE_COOLDOWN)
export const DIAL_MIN = 87.5;          // the FM band of the dial (MHz)
export const DIAL_MAX = 108.5;
export const NOW_MAX = 46;             // the 'Nu op' line is cut beyond this (the card has one line for it)

const clip = (s, n) => { const t = String(s == null ? '' : s).trim(); return t.length <= n ? t : t.slice(0, Math.max(1, n - 1)).trimEnd() + '…'; };

// '98,3' -> 98.3; anything else NaN.
export function parseFreq(s) {
  const v = parseFloat(String(s == null ? '' : s).replace(',', '.'));
  return Number.isFinite(v) ? v : NaN;
}
// Where a frequency sits on the dial, 0..100 (percent), or null without a frequency.
export function dialPct(freq) {
  const f = typeof freq === 'number' ? freq : parseFreq(freq);
  if (!Number.isFinite(f)) return null;
  return Math.round(Math.max(0, Math.min(100, ((f - DIAL_MIN) / (DIAL_MAX - DIAL_MIN)) * 100)) * 10) / 10;
}
// The marks on the dial: one per channel the player can pick (list: radio.js channelList()).
export const dialMarks = (list) => (list || []).filter((z) => z && z.status !== 'closed' && z.status !== 'hidden')
  .map((z) => ({ id: z.id, pct: dialPct((channelById(z.id) || z).frequency || z.frequency) }))
  .filter((m) => m.pct != null);

// What plays now, as one line. now: radio.js radioNowInfo() ({ kind, title, artist }). Without a title the channel's own DJ fragment
// (its ident) stands there, so the line is never empty on a channel that just started.
export function nowLine(now, chan) {
  if (now && now.kind === 'muziek' && now.title) return clip(now.artist ? `${now.title} · ${now.artist}` : now.title, NOW_MAX);
  if (now && now.kind === 'praatje' && chan && chan.dj) return clip(`${chan.dj} aan het woord`, NOW_MAX);
  if (now && now.kind === 'reclame') return 'Reclame';
  return chan && chan.ident ? clip(chan.ident, NOW_MAX) : '';
}

// The card itself. source: 'speler' (his own key or wheel), 'bestuurder' (Samen spelen: the driver picked it, a passenger sees it).
// Gives { kind: 'zender' | 'uit', id, emblem, title, eyebrow, genre, nowLabel, now, dial, marks, label } (label: one sentence for
// screen readers).
export function cardModel({ channelId = null, on = true, now = null, source = 'speler', list = [] } = {}) {
  const marks = dialMarks(list);
  if (!on) {
    return { kind: 'uit', id: OFF_EMBLEM, emblem: OFF_EMBLEM, title: 'Radio uit', eyebrow: 'Radio', genre: 'Even stilte', nowLabel: '', now: '', dial: null, marks, label: 'Radio uit' };
  }
  const chan = channelById(channelId) || CHANNELS[0];
  const freq = chan.frequency ? `${chan.frequency} FM` : '';
  const eyebrow = source === 'bestuurder' ? [freq, 'de bestuurder kiest'].filter(Boolean).join(' · ') : [freq, chan.dj ? `met ${chan.dj}` : ''].filter(Boolean).join(' · ');
  const line = nowLine(now, chan);
  const isTitle = !!(now && now.kind === 'muziek' && now.title);
  return {
    kind: 'zender', id: chan.id, emblem: chan.id, title: chan.name, eyebrow, genre: clip(chan.sub, 44),
    nowLabel: isTitle ? 'Nu op' : 'Zender', now: line, dial: dialPct(chan.frequency), marks,
    label: `${chan.name}${freq ? ', ' + freq : ''}${line ? '. ' + (isTitle ? 'Nu op: ' : '') + line : ''}`,
  };
}

// --- timing (radiocardui.js keeps the clock, these are the decisions) ----------------------------------------------------------------
// A new card or an update of the one that is up: { show: true, fresh } where fresh says whether it slides in (nothing was up) or only
// swaps its content (a quick next tap). hideAt is when it goes.
export function cardTiming({ visible = false, now = 0 } = {}) {
  return { fresh: !visible, hideAt: now + CARD_SHOW_S };
}
// The record started and its title came in: the card keeps standing long enough to read it.
export const extendFor = (hideAt, now) => Math.max(hideAt, now + CARD_TITLE_EXTRA_S);

// Wait-until-settled: note(id, t) on every change, due(t) gives the id once when nothing changed for `settle` seconds (else null).
// Used for the DJ ident (IDENT_SETTLE_S) and for sharing the driver's choice in Samen spelen (SHARE_SETTLE_S).
export function createSettle(settle) {
  let id = null, at = 0;
  return {
    note(v, t) { id = v; at = t; },
    cancel() { id = null; },
    pending: () => id,
    due(t) {
      if (id == null || t - at < settle) return null;
      const v = id; id = null; return v;
    },
  };
}

// The N key in short (radiocontrol.js createNKey gives the gesture, this says what it does): a tap is the next channel, and when the
// radio is off a tap turns it back on with the channel it had (the next tap goes on from there); Shift+N is on or off, Alt+N back.
export function tapAction(gesture, on) {
  if (gesture === 'next') return on ? 'volgende' : 'aan';
  if (gesture === 'prev') return on ? 'vorige' : 'aan';
  if (gesture === 'toggle') return on ? 'uit' : 'aan';
  if (gesture === 'wheel') return 'wiel';
  return null;
}

// Slow motion behind the radio wheel (like the big open-world games): the game runs at WHEEL_SLOW while the wheel is open, eased in
// and out, never in a Samen spelen session (the world is shared there) and not during a film. Gives the next factor.
export const WHEEL_SLOW = 0.35;
export const WHEEL_SLOW_RATE = 9; // per second towards the target
export function wheelSlowStep(cur, { open = false, shared = false, dt = 0 } = {}) {
  const target = open && !shared ? WHEEL_SLOW : 1;
  const c = Number.isFinite(cur) ? cur : 1;
  const k = Math.min(1, Math.max(0, dt) * WHEEL_SLOW_RATE);
  const v = c + (target - c) * k;
  return Math.abs(v - target) < 0.01 ? target : v;
}

// The zenderkaart on screen (kwaliteitsronde 0.70, F3q): DOM only, the rules are in radiocard.js (tested) and the badges in
// channelemblems.js. A paper plate in zone E (above the minimap, where the radio notice and an achievement live, hudrules.js) with
// the channel's emblem, its name, frequency and DJ, the genre, what plays now and a frequency dial whose needle slides to the channel.
// It is the direct answer to the player's own key (N, Shift+N, Alt+N, the wheel), not a notice: it shows at once, a quick next tap
// swaps the content of the same card, and an achievement that holds zone E goes first (the card then waits a moment or lets it be;
// the chip by the speedometer still lights up). "Beweging beperken" turns every slide and stamp into a plain fade (the --ds-m-* tokens
// go to 0). Local per player: in Samen spelen a passenger sees the card when the driver picks a channel (radio.js), nothing more.
import { emblemSvg, emblemColor } from './channelemblems.js';
import { cardTiming, extendFor } from './radiocard.js';
import { zones, P2 } from './hudrules.js';
import { escapeHtml as esc } from './htmlescape.js';

const OWNER = 'zenderkaart';
const WAIT_E_S = 1.5; // an achievement in zone E: the card waits this long for the zone, then it lets it be


let el = null, parts = null, visible = false, hideAt = 0, clock = 0, waitE = 0, pending = null, shownId = '';

function ensure() {
  if (el || typeof document === 'undefined') return el;
  const host = document.getElementById('hud');
  if (!host) return null;
    el = document.createElement('div');
  el.id = 'radio-kaart';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-atomic', 'true');
  el.innerHTML = '<div class="rk-beeld"></div><div class="rk-tekst"><small class="rk-boven"></small><b class="rk-naam"></b><span class="rk-genre"></span></div>' +
    '<div class="rk-nu"><i class="rk-eq" aria-hidden="true"><i></i><i></i><i></i></i><em></em><span></span></div><div class="rk-schaal" aria-hidden="true"><span class="rk-naald"></span></div>';
  host.appendChild(el);
  parts = {
    beeld: el.querySelector('.rk-beeld'), boven: el.querySelector('.rk-boven'), naam: el.querySelector('.rk-naam'), genre: el.querySelector('.rk-genre'),
    nu: el.querySelector('.rk-nu'), nuLabel: el.querySelector('.rk-nu em'), nuTekst: el.querySelector('.rk-nu span'), schaal: el.querySelector('.rk-schaal'), naald: el.querySelector('.rk-naald'),
  };
  return el;
}

const setText = (node, t) => { if (node && node.textContent !== t) node.textContent = t; };

function fill(m) {
  if (shownId !== m.emblem) { parts.beeld.innerHTML = emblemSvg(m.emblem, { size: 72 }); shownId = m.emblem; }
  el.style.setProperty('--rk-kleur', emblemColor(m.emblem));
  setText(parts.boven, m.eyebrow);
  setText(parts.naam, m.title);
  setText(parts.genre, m.genre);
  parts.nu.hidden = !m.now;
  setText(parts.nuLabel, m.nowLabel ? m.nowLabel + ':' : '');
  setText(parts.nuTekst, m.now);
  el.classList.toggle('rk-muziek', m.nowLabel === 'Nu op');
  // the dial: a dot per channel, the current one solid, the needle on the frequency
  parts.schaal.hidden = m.dial == null;
  const marks = (m.marks || []).map((k) => `<span class="rk-merk${k.id === m.id ? ' rk-hier' : ''}" style="left:${k.pct}%"></span>`).join('');
  if (parts.schaal.dataset.marks !== marks) {
    parts.schaal.querySelectorAll('.rk-merk').forEach((n) => n.remove());
    parts.schaal.insertAdjacentHTML('afterbegin', marks);
    parts.schaal.dataset.marks = marks;
  }
  if (m.dial != null) el.style.setProperty('--rk-p', m.dial + '%');
  el.setAttribute('aria-label', m.label || m.title);
}

function replay(cls) {
  el.classList.remove(cls);
  void el.offsetWidth; // restart the one-shot animation
  el.classList.add(cls);
}

function takeZone() {
  const o = zones.occupant('E');
  if (o && o.owner !== OWNER) return false;
  return zones.occupy('E', OWNER, P2);
}

function showNow(m) {
  const t = cardTiming({ visible, now: clock });
  fill(m);
  hideAt = t.hideAt;
  if (t.fresh) { visible = true; replay('on'); el.classList.remove('rk-wissel'); }
  else replay('rk-wissel');
}

// Show (or update) the card. m: radiocard.js cardModel(). Returns true when it is on screen now.
export function showRadioCard(m) {
  if (!m || !ensure()) return false;
  if (!takeZone()) { pending = m; waitE = WAIT_E_S; return false; }
  pending = null;
  showNow(m);
  return true;
}

// why: a short word in data-weg for a test run (tijd, prestatie, wiel, film, uit), never shown to the player
export function hideRadioCard(why = 'weg') {
  pending = null;
  if (!el || !visible) return;
  visible = false;
  el.dataset.weg = why;
  el.classList.remove('on', 'rk-wissel');
  zones.vacate('E', OWNER);
}

export const radioCardUp = () => visible;

// The record started while the card is up: its title replaces the DJ line and the card stays long enough to read it. True when taken
// (then no separate notice is needed).
export function radioCardTrack(m) {
  if (!visible || !el || !m) return false;
  fill(m);
  hideAt = extendFor(hideAt, clock);
  return true;
}

// Every frame from radio.js. dt in s; held: a menu, a film or a loading screen (the card waits and the clock stands still).
export function updateRadioCard(dt, { held = false } = {}) {
  if (!el) return;
  if (held) return;
  clock += Math.max(0, dt) || 0;
  if (pending) {
    waitE -= dt;
    if (takeZone()) { const m = pending; pending = null; showNow(m); }
    else if (waitE <= 0) pending = null;
    return;
  }
  if (!visible) return;
  // an achievement or a card took zone E after all: give way at once
  const o = zones.occupant('E');
  if (o && o.owner !== OWNER) { hideRadioCard('zone:' + o.owner); return; }
  if (clock >= hideAt) hideRadioCard('tijd');
}

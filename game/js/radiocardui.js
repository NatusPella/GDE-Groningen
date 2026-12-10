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

const CSS = `
#radio-kaart { position: absolute; left: var(--hud-edge, 46px); bottom: calc(var(--mm-bottom, 46px) + var(--mm-size, 250px) + 14px); z-index: 4;
  display: grid; grid-template-columns: auto 1fr; column-gap: 14px; row-gap: 8px; align-items: center; box-sizing: border-box;
  width: min(372px, calc(34vw / var(--ui, 1))); padding: 12px 16px 10px 12px;
  background: var(--hud-plaat, var(--ds-c-ink-papier)); color: var(--hud-inkt, var(--ds-c-ink-inkt)); border: var(--hud-rand, 3px solid var(--ds-c-ink-inkt));
  border-radius: 10px; box-shadow: var(--hud-schaduw, var(--ds-schaduw-hard)); pointer-events: none; overflow: hidden;
  opacity: 0; visibility: hidden; transform: translateX(-28px) scale(0.97); transform-origin: left center;
  transition: opacity var(--ds-m-lang) var(--ds-m-uit), transform var(--ds-m-lang) var(--ds-m-stempel), visibility 0s linear var(--ds-m-lang); }
#radio-kaart::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 7px; background: var(--rk-kleur, var(--ds-c-ink-bord)); border-right: 2px solid var(--hud-inkt, var(--ds-c-ink-inkt)); }
#radio-kaart.on { opacity: 1; visibility: visible; transform: none; transition: opacity var(--ds-m-lang) var(--ds-m-uit), transform var(--ds-m-lang) var(--ds-m-stempel), visibility 0s; }
#radio-kaart .rk-beeld { grid-row: 1; grid-column: 1; width: 72px; height: 72px; margin-left: 6px; display: grid; place-items: center; }
#radio-kaart .rk-beeld svg { width: 72px; height: 72px; display: block; }
#radio-kaart .rk-tekst { grid-row: 1; grid-column: 2; display: flex; flex-direction: column; gap: 1px; min-width: 0; line-height: 1.1; }
#radio-kaart .rk-boven { font-size: var(--ds-t-kaart-eyebrow); font-weight: 800; letter-spacing: var(--ds-ls-label, 0.04em); text-transform: uppercase; color: var(--ds-c-ink-bord); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#radio-kaart .rk-naam { font-family: var(--ds-font-zeef-kop); font-weight: 800; font-size: calc(var(--ds-t-kaart-titel) * 1.25); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#radio-kaart .rk-genre { font-family: var(--hud-zinnen, var(--ds-font-zeef-tekst)); font-size: var(--ds-t-kaart-hulp); color: var(--hud-inkt-zacht, var(--ds-c-inkt-zacht)); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#radio-kaart .rk-nu { grid-row: 2; grid-column: 1 / -1; display: flex; align-items: center; gap: 8px; min-width: 0; margin-left: 6px; padding: 5px 8px; border-radius: 6px;
  background: color-mix(in srgb, var(--hud-inkt, var(--ds-c-ink-inkt)) 8%, transparent); font-family: var(--hud-zinnen, var(--ds-font-zeef-tekst)); font-size: var(--ds-t-kaart-hulp); }
#radio-kaart .rk-nu[hidden] { display: none; }
#radio-kaart .rk-nu em { font-style: normal; font-weight: 800; flex: none; }
#radio-kaart .rk-nu span { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#radio-kaart .rk-eq { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; flex: none; }
#radio-kaart .rk-eq i { width: 3px; height: 100%; background: var(--rk-kleur, var(--ds-c-ink-bord)); transform-origin: bottom; transform: scaleY(0.45); }
#radio-kaart.rk-muziek .rk-eq i { animation: rk-eq calc(var(--ds-m-max) * 2) var(--ds-m-inuit) infinite alternate; }
#radio-kaart.rk-muziek .rk-eq i:nth-child(2) { animation-delay: calc(var(--ds-m-max) * -1.2); }
#radio-kaart.rk-muziek .rk-eq i:nth-child(3) { animation-delay: calc(var(--ds-m-max) * -0.5); }
#radio-kaart .rk-schaal { grid-row: 3; grid-column: 1 / -1; position: relative; height: 16px; margin: 0 2px 0 8px;
  background: repeating-linear-gradient(90deg, color-mix(in srgb, var(--hud-inkt, var(--ds-c-ink-inkt)) 40%, transparent) 0 1px, transparent 1px 5%); background-size: 100% 6px; background-repeat: no-repeat; background-position: 0 100%;
  border-bottom: 2px solid var(--hud-inkt, var(--ds-c-ink-inkt)); }
#radio-kaart .rk-schaal[hidden] { display: none; }
#radio-kaart .rk-merk { position: absolute; bottom: 0; width: 6px; height: 6px; margin-left: -3px; border-radius: 50%; background: var(--hud-inkt, var(--ds-c-ink-inkt)); opacity: 0.55; transform: translateY(-8px); }
#radio-kaart .rk-merk.rk-hier { opacity: 1; }
#radio-kaart .rk-naald { position: absolute; top: -2px; bottom: -2px; left: var(--rk-p, 50%); width: 3px; margin-left: -1.5px; background: var(--ds-c-ink-roze, #e8505b); box-shadow: 1px 0 0 var(--hud-inkt, var(--ds-c-ink-inkt));
  transition: left var(--ds-m-lang) var(--ds-m-inuit); }
#radio-kaart.rk-wissel .rk-beeld svg { animation: rk-stempel var(--ds-m-lang) var(--ds-m-stempel); }
#radio-kaart.rk-wissel .rk-tekst { animation: rk-schuif var(--ds-m-midden) var(--ds-m-uit); }
@keyframes rk-stempel { from { transform: scale(1.22) rotate(-7deg); opacity: 0.35; } to { transform: none; opacity: 1; } }
@keyframes rk-schuif { from { transform: translateY(7px); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes rk-eq { from { transform: scaleY(0.3); } to { transform: scaleY(1); } }
html.reduce-motion #radio-kaart, html.reduce-motion #radio-kaart.on { transform: none; }
html.reduce-motion #radio-kaart.rk-muziek .rk-eq i { animation: none; }
@media (prefers-reduced-motion: reduce) { #radio-kaart, #radio-kaart.on { transform: none; } #radio-kaart.rk-muziek .rk-eq i { animation: none; } }
`;

let el = null, parts = null, visible = false, hideAt = 0, clock = 0, waitE = 0, pending = null, shownId = '';

function ensure() {
  if (el || typeof document === 'undefined') return el;
  const host = document.getElementById('hud');
  if (!host) return null;
  const s = document.createElement('style'); s.id = 'style-radiokaart'; s.textContent = CSS; document.head.appendChild(s);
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

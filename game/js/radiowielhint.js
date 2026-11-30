// De hint voor het radiowiel (30-11): een chip in de HUD die zegt hoe je het wiel opent, met de toets of knop van het apparaat dat de speler
// nu gebruikt (toetsenbord: Houd N vast; controller: de knop of de weg via het acties-wiel; aanraking: tik op de chip zelf).
// De regels (eerste drie keer groot, daarna klein, weg na het eerste gebruik) staan in radiowiel.js (getest); hier staat alleen de DOM.
// De tellers lopen mee in gde-hints-gezien (contexthints.js widgetUitlegKlaar), uit te zetten met Instellingen > Toetshints of Uitleg voor nieuwe spelers.
// Lokaal per speler: niets over het net.
import { hoofdspeler } from './players.js';
import { getSettings } from './settings.js';
import { getDevice, onDeviceChange } from './inputdevice.js';
import { braceKeysHtml } from './keycap.js';
import { icoon } from './icons.js';
import { padState } from './gamepad.js';
import { isSamenSessie } from './controls.js';
import { isCinematicActive } from './cinematics.js';
import { isPauseMenuOpen } from './pausestate.js';
import { widgetUitlegNodig, widgetUitlegKlaar } from './contexthints.js';
import { radioKeyBlocked, openRadioWheel, setRadioWheelHook } from './radio.js';
import { radialIsOpen } from './actionradial.js';
import { radioPaths, radioPassenger } from './radiocontrol.js';
import { HINT_IDS, HINT_STRONG_S, hintPlan, hintShouldStart } from './radiowiel.js';

const CSS = `
#radio-hint { position: fixed; left: 50%; bottom: 168px; transform: translateX(-50%); z-index: 640; display: flex; align-items: center; gap: var(--ds-s-2); box-sizing: border-box; padding: var(--ds-s-1) var(--ds-s-3); background: var(--ds-zeef-bg); color: var(--ds-zeef-tx); border: var(--ds-lijn) solid var(--ds-c-ink-inkt); border-radius: var(--ds-r); box-shadow: var(--ds-schaduw-hard-klein); font-family: var(--ds-font-zeef-tekst); font-size: var(--ds-t-hulp); pointer-events: none; opacity: 0.8; white-space: nowrap; }
#radio-hint[hidden] { display: none; }
#radio-hint .ic { width: 18px; height: 18px; flex: none; }
#radio-hint.rh-groot { bottom: 188px; padding: var(--ds-s-2) var(--ds-s-4); border-width: var(--ds-lijn-zeef); font-size: var(--ds-t-body); font-weight: 800; opacity: 1; background: var(--ds-c-ink-geel); color: var(--ds-c-ink-inkt); animation: rh-puls 1.4s ease-in-out infinite; }
#radio-hint.rh-groot .ic { width: 26px; height: 26px; }
html.touch-play #radio-hint, html.dev-touch #radio-hint { pointer-events: auto; cursor: pointer; min-height: 48px; }
html.dev-touch #radio-hint { bottom: 120px; }
@keyframes rh-puls { 0%, 100% { transform: translateX(-50%) scale(1); } 50% { transform: translateX(-50%) scale(1.05); } }
@media (prefers-reduced-motion: reduce) { #radio-hint.rh-groot { animation: none; } }
body.hide-hints #radio-hint { display: none; }
`;

let el = null, lastKey = '', strongLeft = 0, wasVeh = null, footShown = false, playT = 0;

const seenSet = () => new Set([...HINT_IDS.shows, HINT_IDS.used].filter((id) => !widgetUitlegNodig(id)));

function ensureEl() {
  if (el) return el;
  const s = document.createElement('style'); s.id = 'style-radiohint'; s.textContent = CSS; document.head.appendChild(s);
  el = document.createElement('div'); el.id = 'radio-hint'; el.hidden = true; el.setAttribute('role', 'button'); el.setAttribute('aria-label', 'Radiowiel openen');
  // aanraking: de chip is het radio-icoon op het scherm dat het wiel opent
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); openRadioWheel(); });
  document.body.appendChild(el);
  return el;
}

function render(plan) {
  const node = ensureEl();
  if (!plan) { if (!node.hidden) node.hidden = true; lastKey = ''; return; }
  const key = plan.mode + '|' + plan.device + '|' + plan.text;
  if (key !== lastKey) {
    lastKey = key;
    node.className = plan.mode === 'groot' ? 'rh-groot' : 'rh-klein';
    node.innerHTML = icoon('muziek', { cls: 'rh-ic' }) + '<span>' + braceKeysHtml(plan.text) + '</span>';
  }
  node.hidden = false;
}

// Elk beeld aangeroepen vanuit main.js.
export function updateRadioHint(dt, w) {
  if (typeof document === 'undefined' || !document.body.classList.contains('game-started')) return;
  const p = hoofdspeler(w);
  const inVehicle = !!(p && p.inVehicle);
  const s = getSettings();
  const device = getDevice();
  const dead = !!(w.health <= 0 || w.pendingRespawn);
  const blocked = !!(w.paused || isPauseMenuOpen() || isCinematicActive() || radioKeyBlocked(w) || radialIsOpen() || dead || (w.wanted | 0) > 0
    || radioPassenger(w, inVehicle));
  playT += dt;
  // een radio-moment: net ingestapt, of het eerste rustige moment te voet
  let moment = false;
  if (wasVeh !== null && inVehicle && !wasVeh) moment = true;
  if (!inVehicle && !footShown && playT > 40) moment = true;
  wasVeh = inVehicle;
  const enabled = s.onboardingTips !== false && s.showHints !== false;
  const seen = seenSet();
  if (moment && !blocked && strongLeft <= 0) {
    const id = hintShouldStart({ enabled, blocked, moment }, seen);
    if (id) { widgetUitlegKlaar(id); strongLeft = HINT_STRONG_S; }
    if (!inVehicle) footShown = true;
  }
  if (strongLeft > 0 && !blocked) strongLeft -= dt;
  const paths = radioPaths(padState().ctx, isSamenSessie(w));
  const via = !(paths && paths.dial.some((d) => d.startsWith('houd')));
  render(hintPlan({ enabled, blocked, inVehicle, strongLeft, device, routeViaWheel: via }, seen));
}

// Het wiel is geopend (N vasthouden, het acties-wiel of een tik op de chip): de hint heeft zijn werk gedaan.
setRadioWheelHook(() => { widgetUitlegKlaar(HINT_IDS.used); strongLeft = 0; if (el) { el.hidden = true; lastKey = ''; } });
onDeviceChange(() => { lastKey = ''; });

// De hint voor het radiowiel (30-11): een chip in de HUD die zegt hoe je het wiel opent, met de toets of knop van het apparaat dat de speler
// nu gebruikt (toetsenbord: Houd N vast; controller: de knop of de weg via het acties-wiel; aanraking: tik op de chip zelf).
// De regels (eerste drie keer groot, daarna klein, weg na het eerste gebruik) staan in radiowiel.js (getest); hier staat alleen de DOM.
// De tellers lopen mee in gde-hints-gezien (contexthints.js widgetUitlegKlaar), uit te zetten met Instellingen > Toetshints of Uitleg voor nieuwe spelers.
// Lokaal per speler: niets over het net.
// Kwaliteitsronde 0.70 (S6): de chip staat niet meer met vaste px boven alles (z-index 640: over het pauzemenu, het laadscherm en de
// locatiekaart op 720p). Hij ligt onder menu's en laadscherm (z-index 30), wacht tijdens laden, film, een menu en een gesprek met
// ondertitel (de holds van de meldingenwachtrij), en schuift boven de HUD-vlakken die hij raakt (hintkit.js chipBottom, gemeten).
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
import { noticeHeldBy, MISSIE_HOLD } from './notifyqueue.js';
import { chipBottom } from './hintkit.js';

const CSS = `
#radio-hint { position: fixed; right: var(--hud-edge, 46px); bottom: var(--rh-bottom, 168px); z-index: 30; display: flex; align-items: center; gap: var(--ds-s-2); box-sizing: border-box; padding: var(--ds-s-1) var(--ds-s-3); background: var(--ds-zeef-bg); color: var(--ds-zeef-tx); border: var(--ds-lijn) solid var(--ds-c-ink-inkt); border-radius: var(--ds-r); box-shadow: var(--ds-schaduw-hard-klein); font-family: var(--ds-font-zeef-tekst); font-size: var(--ds-t-hulp); pointer-events: none; opacity: 0.8; white-space: nowrap; }
#radio-hint[hidden] { display: none; }
#radio-hint .ic { width: 18px; height: 18px; flex: none; }
#radio-hint.rh-groot { bottom: var(--rh-bottom, 188px); padding: var(--ds-s-2) var(--ds-s-4); border-width: var(--ds-lijn-zeef); font-size: var(--ds-t-body); font-weight: 800; opacity: 1; background: var(--ds-c-ink-geel); color: var(--ds-c-ink-inkt); }
#radio-hint.rh-groot .ic { width: 26px; height: 26px; }
html.touch-play #radio-hint, html.dev-touch #radio-hint { pointer-events: auto; cursor: pointer; min-height: 48px; }
html.touch-play #radio-hint, html.dev-touch #radio-hint { right: auto; left: 50%; transform: translateX(-50%); }
html.dev-touch #radio-hint { bottom: 120px; }
body.hide-hints #radio-hint { display: none; }
`;

let el = null, lastKey = '', strongLeft = 0, wasVeh = null, footShown = false, playT = 0, placeT = 0, placeOk = true;

// De HUD-vlakken onderin waar de chip niet over mag (locatie en id, snelheid, toetsenrij, ondertitel, de overslaanknop).
const OBSTACLES = '#hud .hud-fcol, #hud .hud-speedo.visible, #hud .hud-speedo.visible .sp-zender:not([hidden]), #hud .hud-vehname.on, #hud .hud-minimap-wrap, .ds-sub:not(:empty), #story-skip:not([hidden]), #story-stuck:not([hidden])';
function place(node) {
  const r = node.getBoundingClientRect();
  if (!r.width) return true;
  const obstacles = [...document.querySelectorAll(OBSTACLES)].map((e) => e.getBoundingClientRect()).filter((o) => o.width > 0 && o.height > 0);
  const touch = /\b(touch-play|dev-touch)\b/.test(document.documentElement.className); // op aanraken staan rechtsonder de knoppen
  const base = touch ? (node.classList.contains('rh-groot') ? 188 : 168) : 46;
  const b = chipBottom({ viewH: window.innerHeight, chip: { left: r.left, right: r.right, height: r.height }, obstacles, base });
  if (b == null) return false;
  node.style.setProperty('--rh-bottom', b + 'px');
  return true;
}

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
  // de radiohint en de toetsenrij delen de hintplek: zolang de chip er staat wijkt de rij
  const aan = !!plan;
  if (aan !== document.body.classList.contains('radio-hint-on')) document.body.classList.toggle('radio-hint-on', aan);
  if (!plan) { if (!node.hidden) node.hidden = true; lastKey = ''; return; }
  const key = plan.mode + '|' + plan.device + '|' + plan.text;
  const fresh = key !== lastKey;
  if (fresh) {
    lastKey = key;
    node.className = plan.mode === 'groot' ? 'rh-groot' : 'rh-klein';
    node.innerHTML = icoon('muziek', { cls: 'rh-ic' }) + '<span>' + braceKeysHtml(plan.text) + '</span>';
  }
  // opnieuw meten twee keer per seconde (en bij een nieuwe tekst): de HUD verschuift met voertuig en ondertitel
  if (placeT <= 0 || fresh) { node.hidden = false; placeOk = place(node); placeT = 0.5; }
  if (node.hidden === placeOk) node.hidden = !placeOk;
}

// Elk beeld aangeroepen vanuit main.js.
export function updateRadioHint(dt, w) {
  if (typeof document === 'undefined' || !document.body.classList.contains('game-started')) return;
  const p = hoofdspeler(w);
  const inVehicle = !!(p && p.inVehicle);
  const s = getSettings();
  const device = getDevice();
  const dead = !!(w.health <= 0 || w.pendingRespawn);
  // 1-12: de gele chip lag over de koopknop van het winkelmenu (body.shop-open, shopui.js): in een winkel is geen radiohint
  const inWinkel = document.body.classList.contains('shop-open');
  // laden, opstart, film, een schermvullend menu of de kaart, een gesprek met ondertitel (de holds van notifyqueue.js; de missie zelf niet)
  const held = noticeHeldBy([MISSIE_HOLD, 'mission', 'intensity']).length > 0;
  const blocked = !!(inWinkel || held || w.paused || isPauseMenuOpen() || isCinematicActive() || radioKeyBlocked(w) || radialIsOpen() || dead || (w.wanted | 0) > 0 || document.body.classList.contains('hud-keyhint-on')
    || radioPassenger(w, inVehicle) || document.body.classList.contains('cine-hide-hud'));
  placeT -= dt;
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
setRadioWheelHook(() => { widgetUitlegKlaar(HINT_IDS.used); strongLeft = 0; if (el) { el.hidden = true; lastKey = ''; document.body.classList.remove('radio-hint-on'); } });
onDeviceChange(() => { lastKey = ''; });

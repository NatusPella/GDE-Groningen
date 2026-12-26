import { heliStick } from './heliaxis.js'; // #1616: analoge heli-stick
import { hoofdspeler } from './players.js';
import { gastStuurVoertuig } from './multiplayermeerijcam.js'; // een gast achter het stuur (F3b)
// Controller support through the Gamepad API (Xbox, PlayStation, Steam Deck;
// anything in the browser's "standard" mapping). Polled once per animation
// frame. Buttons become the keys the game already knows (controls.js
// PAD_MAPS, per situation) and are sent as key events to the focused
// element, so every menu, minigame and cutscene that listens for keys works
// unchanged; the sticks and triggers feed input.js directly (analog walking,
// steering, the camera, the mouse buttons). The last input used decides
// which glyphs the hints show: `pad-active` on <html> plus `data-pad` with
// the controller family; any real key or mouse use switches back.
import { comboVoor, maakHerhaal, COMBO_TEKST } from './padcombo.js'; // besluit 14: LT + A herhaalt je laatste actie, LT + Y wisselt van voertuig
import { padOverride, PAD_BUTTONS, PAD_MAPS, PAD_COOP, GAME_PAD_CTX, buttonSlots, physicalButton, bindContextFor, setContextProvider, nintendoSwap, padFamily, coopVraag, vraagOverlay, vraagInloopKlaar, faalHulpSlot, FAALHULP_KAART, HENGEL_HINT, isSamenSessie, WHEEL_CTX, WHEEL_HOLD_MS } from './controls.js';
import { getSettings, onSettingsChange } from './settings.js';
import { sendKey } from './input.js';
import { playerBusy } from './busy.js';
import { padWegPauzeert, PAD_WEG_TEKST, radialDeadzone, OUTER_DEAD, padLookYSign, pickPad, spatialNext, nextSelectIndex, isPadTextField, DEAD } from './padlogic.js';
import { stickSteerCurve, pedalAxis } from './pedalfeel.js';
import { noteDevice, onDeviceChange, notePadActivity } from './inputdevice.js';
import { createSituationFilter, ctxAlive, padSignal } from './controlsituation.js';
import { hapticScale, hapticFrame, makeHapticState, eventProfile, drainHapticEvents, playHaptic, stopHaptic, makeRumbleDriver, driveRumble, rumbleEvent, stopRumble } from './haptics.js';
import { reducedMotion } from './motion.js';
import { openRadial, closeRadial, radialIsOpen, radialAim, radialStep, radialPage, radialChoose, setRadialRunner, itemKeys } from './actionradial.js';
import { initActionRadialUi } from './actionradialui.js';
import { kaartPadStand, kaartPadKnop, pijlVerplaatstFocus, KAART_PAD_FOCUS, KAART_PAD_PANNEN } from './kaartpad.js';
import { isRondvaartboot } from './kadedienst.js'; // het wiel toont 'Kadedienst starten' alleen in een rondvaartboot

const TRIGGER_ON = 0.35;
const TRIGGER_OFF = 0.2;
const STICK_KEY_ON = 0.5;
const STICK_KEY_OFF = 0.35;
const REPEAT_DELAY = 380;
const REPEAT_EVERY = 110;
// the right stick at full tilt turns the camera like this many mouse px a second
const LOOK_PX_PER_S = 1100;
const WHEEL_TICK = 100;

let input = null;
let world = null;
let hooks = {};
let active = false;
let family = 'xbox';
let ctx = 'menu';
let lastT = 0;
let vraagSinds = null; // sinds wanneer een J/N-vraag openstaat (null: geen)
let padIndex = -1;
// slot -> pressed last frame
const prevSlots = {};
// what each held slot sent, so its release undoes exactly that
const heldAction = {};
// stick-made keys held right now
const stickKeys = new Set();
const repeatAt = {};
let capture = null;
let captureBlock = new Set();
let slotMap = buttonSlots({});
const listeners = new Set();
let sprintLatch = false;
const herhaal = maakHerhaal(); // de laatste actietoets per situatie (padcombo.js)
let slotsNu = {};              // de stand van alle knoppen in dit beeld, voor de combinaties met LT
// Het acties-wiel (controls.js wheelItemsFor, actionradial.js): Overzicht (view) kort is de kaart, lang (of een tik in de tikstand) is het wiel.
// idle: los; down: ingedrukt, nog geen keuze; wheel: het wiel is door deze druk geopend of gesloten, loslaten doet niets meer.
let viewState = 'idle';
let viewAt = 0;
let radialSeen = false; // het wiel stond al open toen de vorige pollronde begon
// toetsen die het wiel indrukte en die over een paar beelden weer loskomen (Shift+N moet minstens een beeld Shift houden)
const pendingUp = [];
const WHEEL_KEY_MS = 90;


// de mixer van haptics.js: gladde, begrensde trilling, hoogstens één effect per 100 ms, meteen uit bij pauze en focusverlies
const rumbler = makeRumbleDriver();
const rumbleIo = { play: (s, w, ms) => playHaptic(currentPad(), s, w, ms), stop: () => stopHaptic(currentPad()) };
let rumbleNow = 0;
function stopRumbling() { stopRumble(rumbler, rumbleIo); }

export function onPadChange(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

// the hint source setting can pin the glyphs to keys or to the controller
function hintsOnPad() {
  const src = getSettings().hintSource;
  return src === 'pad' ? true : src === 'keys' ? false : active;
}

// Index of the pad that drives player 1 (-1: none); coop gives player 2 another.
export function activePadIndex() { return padIndex; }

export function padState() {
  return { active: hintsOnPad(), family, ctx, vraag: vraagSinds != null };
}

export function isPadActive() {
  return hintsOnPad();
}

function emit() {
  for (const cb of listeners) cb(padState());
}

function layoutFor(id) {
  const pref = getSettings().padLayout;
  return pref && pref !== 'auto' ? pref : padFamily(id);
}

function refreshSlotMap() {
  slotMap = buttonSlots(padBinds, family, ctx);
}

function setActive(on, id) {
  const fam = on ? layoutFor(id) : family;
  if (on === active && fam === family) return;
  active = on;
  if (on) noteDevice('pad');
  family = fam;
  refreshSlotMap();
  if (input) input.padLook = on;
  const html = document.documentElement;
  html.classList.toggle('pad-active', on);
  html.dataset.pad = family;
  if (!on) {
    stopRumbling();
    releaseAll(); closeRadial(); viewState = 'idle';
    // #1297: a button held when the pad drops out (or the keyboard takes over) is released above; forget its last
    // state too, otherwise the first press of that button after reconnecting looks like 'still held' and is swallowed
    for (const s of Object.keys(prevSlots)) delete prevSlots[s];
  }
  emit();
}

// Next button press goes to cb(slot as pressed physically) instead of the
// game (the remap screen). Returns a cancel function.
export function capturePadButton(cb) {
  capture = cb;
  // the button that chose the row is still down: it doesn't count
  const pad = currentPad();
  captureBlock = new Set();
  if (pad) pad.buttons.forEach((b, i) => { if (b && (b.pressed || b.value > TRIGGER_OFF)) captureBlock.add(i); });
  return () => { if (capture === cb) capture = null; };
}

function currentPad() {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  if (padIndex >= 0 && pads[padIndex] && pads[padIndex].connected) return pads[padIndex];
  for (const p of pads) if (p && p.connected) return p;
  return null;
}

function started() {
  return document.body.classList.contains('game-started');
}

// De vraag van Samen spelen (J of N) staat in controls.js (coopVraag): de controller en de aanraakbediening
// stellen hem daarmee op precies dezelfde manier (#151).
// Staat de vrije hengelhint van prompts.js (id 'hengel-vrij') onderin? Die verschijnt alleen als je aan de
// waterkant staat met niets anders te doen; zolang hij er staat, hengelt X (#151). Zo hoeft de voetindeling
// zelf geen I te krijgen: X blijft daar F, voor het uitstappen bij de attracties en de aanraakbediening.
function hengelHint() {
  return !!(typeof document !== 'undefined' && document.querySelector && document.querySelector(HENGEL_HINT));
}

// Menu-achtig: de menu-indeling en het schermtoetsenbord (onscreenkeyboard.js) lopen met pijlen, herhaling en de stick als pijlen.
const menuLike = (c = ctx) => c === 'menu' || c === 'osk';

// Which PAD_MAPS table applies right now.
// Een over te slaan cutscene staat in beeld (cinematics.js zet show-skip alleen bij een scène die langer is dan een knipper):
// dan geeft A of Y Spatie, in elke situatie (controls.js PAD_MAPS.film).
function skippableFilmUp() {
  const c = typeof document !== 'undefined' && document.getElementById('cine');
  return !!c && c.classList.contains('active') && c.classList.contains('show-skip');
}

const situation = createSituationFilter();

function context() {
  // het schermtoetsenbord staat open: zijn eigen indeling (A typt, B wist), ook boven het menu of het wachtscherm
  if (document.documentElement.classList.contains('osk-open')) return 'osk';
  if (!started() || (hooks.menuOpen && hooks.menuOpen())) return 'menu';
  if (skippableFilmUp()) return 'film';
  const w = world;
  if (!w) return 'foot';
  if (w.zinnenwielOpen) return 'zinnenwiel'; // het wiel met snelle zinnen leest de controller zelf (#1606, 22)
  if (w.pigeonMode) return 'pigeon';
  if (w.trainDriving) return 'train';
  if (w.challenge && w.challenge.id === 'fjord') return 'foodtruck';
  // de vliegschool (#397) blijft de hele les een activiteit, ook als je in het lesvliegtuig zit: in de lucht
  // de gewone vliegindeling, in het lesmenu de pijlen met A en B (anders stopte B de les en kon je niet bladeren)
  if (w.activityGame === 'vliegschool') {
    const sv = hoofdspeler(w) && hoofdspeler(w).inVehicle;
    if (sv && sv.isPlane) return 'plane';
    if (sv && sv.isHeli) return 'heli';
    return 'vliegschool';
  }
  if (w.voetbalGame) return GAME_PAD_CTX.voetbal; // ook een gast speelt voetbal op zijn eigen scherm (#981)
  if (GAME_PAD_CTX[w.activityGame]) return GAME_PAD_CTX[w.activityGame];
  if (playerBusy(w, ['padel', 'activityGame']).busy) return 'minigame';
  // de wandeling neemt de speler niet over (wandeling.js), maar B hoort hem wel te stoppen
  if (w.wandelingActief) return 'minigame';
  // het wachtscherm als een speler wegvalt (coophold.js) staat stil en heeft doodgewone dialoogknoppen: in de
  // menu-indeling lopen de pijlen erlangs en klikt A de gefocuste (#151)
  if (w.coopHold) return 'menu';
  const v = (hoofdspeler(w) && hoofdspeler(w).inVehicle) || gastStuurVoertuig(w);
  // een vraag van Samen spelen te voet: A is ja, B is nee (#151). In een voertuig blijft de eigen indeling staan en
  // antwoordt de D-pad (controls.js vraagOverlay, P28): anders vielen gas, rem en stuur weg zodra er een stemming kwam.
  if (!v && coopVraag(w)) return 'coopvraag';
  // een zeilboot (boattypes.js `zeil`) vaart met de skûtsje-indeling: Q en Z op de bumpers, D-pad omlaag hengelt
  // in een boot die stilligt (#151); een trekker op het erf heeft zijn eigen werktuigknoppen (#151)
  if (v) return v.isPlane ? 'plane' : v.isHeli ? 'heli' : w.noLookBack || (v.model && v.model.zeil) ? 'skutsje' : v.farm ? 'trekker' : v.gb && getSettings().shiftMode !== 'auto' ? 'vehicleManual' : v.isBus ? 'bus' : 'vehicle';
  // een bijbaan of tekstpaneel dat de invoer opeist (stagechoice, rechtbank, boa, snackbar: minigameUntil) leest
  // de cijfers 1-4, Tab en Backspace: de minigame-indeling heeft ze (#151). In een voertuig (taxi, bus) blijft de
  // voertuigindeling, want daar rijdt de speler.
  if (w.minigameUntil > w.time) return 'minigame';
  if (hengelHint()) return 'hengelen';
  if (hoofdspeler(w) && hoofdspeler(w).zit && !hoofdspeler(w).zit.remote) return 'zit';   // een bankje of stoel (#1400): LB is T
  return 'foot';
}


const tapMode = () => { const t = getSettings().tikStand; return !!t && t !== 'uit'; };
const wheelCtx = () => WHEEL_CTX.includes(ctx) && started() && !(hooks.menuOpen && hooks.menuOpen());
const losseTrekker = (v) => !!v && !v.farm && !!v.model && v.model.name === 'tractor'; // een losse trekker: de aftakas in het wiel (golf4-g1 B5)
// De koppelknop staat in het wiel als koppelen kan (koppelen.js): aan een kar, in een trekker, of met een losse kar vlakbij.
const kanKoppelen = (v) => {
  const m = v && v.model;
  if (!m) return false;
  if (m.trailer) return !!m.kar || /oplegger$/.test(m.vorm || '');
  if (m.vorm === 'trekker') return true;
  return world.vehicles.some((k) => k.model.name === 'aanhanger' && Math.hypot(k.x - v.x, k.y - v.y) < 12);
};
const wheelOpts = () => ({ samen: !!(world && isSamenSessie(world)), tap: tapMode(), rondvaartboot: !!(world && hoofdspeler(world) && isRondvaartboot(hoofdspeler(world).inVehicle)), trekker: !!(world && hoofdspeler(world) && losseTrekker(hoofdspeler(world).inVehicle)), koppel: !!(world && hoofdspeler(world) && kanKoppelen(hoofdspeler(world).inVehicle)) });

// Een gekozen onderdeel van het wiel: dezelfde toetsen als het toetsenbord, even vastgehouden.
function playWheelItem(it) {
  const k = itemKeys(it);
  for (const key of k.down) sendKey('keydown', key, 'pad');
  pendingUp.push({ at: lastT + WHEEL_KEY_MS, keys: k.up }); // de klok van de pollronde (lastT), dezelfde als die van flushUp
}
function flushUp(now) {
  while (pendingUp.length && pendingUp[0].at <= now) for (const key of pendingUp.shift().keys) sendKey('keyup', key, 'pad');
}

// Overzicht in het spel: tik is de kaart (bij het loslaten), houden of (tikstand) een tik opent het wiel.
function viewButton(on, was, now) {
  if (on && !was) {
    viewState = 'down'; viewAt = now;
    if (tapMode() && openRadial(ctx, wheelOpts())) { viewState = 'wheel'; releaseAll(); }
  } else if (on && viewState === 'down' && now - viewAt >= WHEEL_HOLD_MS) {
    if (openRadial(ctx, wheelOpts())) { viewState = 'wheel'; releaseAll(); } else viewState = 'nowheel';
  } else if (!on && was) {
    const tik = viewState === 'down' || viewState === 'nowheel';
    viewState = 'idle';
    if (tik) { sendKey('keydown', 'm', 'pad'); sendKey('keyup', 'm', 'pad'); }
  }
}

// Zolang het wiel open staat gaat geen enkele knop of stick naar het spel: A kiest, B sluit, LB en RB bladeren, de D-pad en de stick kiezen.
function wheelFrame(slots, pad, now) {
  const edge = (s) => slots[s] && !prevSlots[s];
  if (edge('b') || edge('start')) closeRadial();
  else if (edge('view')) { closeRadial(); viewState = 'wheel'; }
  else if (edge('a')) radialChoose();
  else if (edge('lb')) radialPage(-1);
  else if (edge('rb')) radialPage(1);
  else for (const d of ['up', 'down', 'left', 'right']) if (edge(d)) radialStep(d);
  if (!slots.view && viewState === 'wheel') viewState = 'idle';
  const ax = pad.axes || [];
  const [lx, ly] = dz(ax[0] || 0, ax[1] || 0);
  // de rechterstick kiest ook (zoals het radiowiel in GTA); wie hem niet aanraakt kiest met de linker
  const [rx, ry] = dz(ax[2] || 0, ax[3] || 0);
  if (radialIsOpen()) { if (rx || ry) radialAim(rx, ry, 0.5, now); else radialAim(lx, ly, 0.5, now); }
  for (const s of Object.keys(slots)) prevSlots[s] = slots[s];
}

// Sinds wanneer staat er een J/N-vraag open (ms van de pollklok)? Voor de inlooptijd van het antwoord (controls.js).
function trackVraag(now) {
  const open = !!(world && coopVraag(world));
  if (open && vraagSinds == null) vraagSinds = now;
  else if (!open) vraagSinds = null;
}
const isVraagToets = (a) => a === 'j' || a === 'n';

// Besluit 14 (13-12): LT vasthouden maakt van A en Y een combinatie (padcombo.js). true: de druk is hiermee afgehandeld.
function padCombo(slot) {
  const hoofd = world && hoofdspeler(world);
  const v = (hoofd && hoofd.inVehicle) || null;
  const soort = comboVoor({ ctx, slot, ltHeld: !!slotsNu.lt, snelheid: v ? v.speed : 0 });
  if (!soort) return false;
  if (soort === 'herhaal') {
    const key = herhaal.laatste(ctx);
    if (!key) { if (world && world.addMessage) world.addMessage(COMBO_TEKST.geenActie, 2); return true; }
    heldAction[slot] = key; // de loslaat van A stuurt de keyup
    sendKey('keydown', key, 'pad');
    return true;
  }
  return !!(hooks.voertuigWissel && hooks.voertuigWissel()); // false: de speler kan hier niet wisselen, Y blijft Y
}

// #1845: staat de faalkaart met Lichte hulp in beeld?
const faalHulpOpen = () => typeof document !== 'undefined' && !!document.querySelector?.(FAALHULP_KAART);

function press(slot) {
  if (padCombo(slot)) return;
  const map = PAD_MAPS[ctx] || PAD_MAPS.foot;
  let a = map[slot];
  const po = padOverride(ctx, (world && hoofdspeler(world) && hoofdspeler(world).inVehicle) || (world && gastStuurVoertuig(world))); // golf4-g1 (B4): B is the trick on a bike
  if (po && slot in po) a = po[slot];
  if (slot === faalHulpSlot(ctx) && faalHulpOpen()) a = 'h'; // #1845
  const ov = vraagSinds != null ? vraagOverlay(ctx) : null;
  if (ov && ov[slot]) a = ov[slot];
  if (vraagSinds != null && isVraagToets(a) && !vraagInloopKlaar(vraagSinds, lastT)) return; // net voor de kaart ingedrukt: telt niet
  // Samen spelen: in een voertuig geeft D-pad omhoog het stuur (Y op het toetsenbord). Alleen spelen is
  // een sessie van één en houdt de gewone indeling (#560).
  const coop = world && isSamenSessie(world) && PAD_COOP[ctx];
  if (coop && coop[slot]) a = coop[slot];
  if (a == null) return;
  if (ctx === 'menu') a = menuKey(slot, a);
  if (a == null) return;
  if (ctx === 'menu' && ((slot === 'ls' && mapKnop('wissel')) || (a === 'escape' && slot === 'b' && mapKnop('terug')))) return; // #1545
  heldAction[slot] = a;
  if (!menuLike()) herhaal.onthoud(ctx, a); // besluit 14: wat je net deed, kan LT + A herhalen
  if (a === '@fire') { input.mouse.down = true; return; }
  if (a === '@aim') { input.setAim ? input.setAim(true) : (input.mouse.rightDown = true); return; }
  if (a === '@wheel+' || a === '@wheel-') { input.mouse.wheel += a === '@wheel+' ? WHEEL_TICK : -WHEEL_TICK; return; }
  if (a === '@gas' || a === '@brake') return; // analog, in sticks()
  if (slot === 'ls' && a === 'shift' && map.stick === 'move') { sprintLatch = !sprintLatch; delete heldAction[slot]; return; }
  const ev = sendKey('keydown', a, 'pad');
  if (menuLike()) {
    repeatAt[slot] = a.startsWith('arrow') || a === '[' || a === ']' || (ctx === 'osk' && (a === 'backspace' || a === 'pageup' || a === 'pagedown')) ? performance.now() + REPEAT_DELAY : Infinity;
    if (ctx === 'menu') menuFallback(a, ev);
  }
}

function release(slot) {
  const a = heldAction[slot];
  delete heldAction[slot];
  delete repeatAt[slot];
  if (a == null) return;
  if (a === '@fire') { input.mouse.down = false; return; }
  if (a === '@aim') { input.setAim ? input.setAim(false) : (input.mouse.rightDown = false); return; }
  if (a.startsWith('@')) return;
  sendKey('keyup', a, 'pad');
}

// The menus differ a little: B goes back a level in the phone section, A is Space
// on the title screen (the attract intro skips on a held Space), and the
// triggers zoom the map.
function menuKey(slot, a) {
  const open = hooks.phoneOpen && hooks.phoneOpen();
  if (slot === 'b' && open) return 'backspace';
  if (slot === 'a' && !started()) return ' ';
  if ((slot === 'lt' || slot === 'rt') && hooks.mapOpen && hooks.mapOpen()) return slot === 'lt' ? '-' : '+';
  // een open winkel heeft tabbladen (Afdeling): LB en RB wisselen ze net als in het pauzemenu (shopui.js leest [ en ])
  if ((slot === 'lb' || slot === 'rb') && document.body.classList.contains('shop-open')) return slot === 'lb' ? '[' : ']';
  if ((slot === 'lb' || slot === 'rb') && !(hooks.pauseOpen && hooks.pauseOpen())) return null;
  return a;
}

// #1545: de kaart met een controller. De stick en de D-pad schuiven de kaart (kaartpad.js: pannen); L3 wisselt naar de focusstand
// (door de knoppen boven de kaart) en B gaat daaruit eerst terug. Een popup, een plekkaart met focus of een zoekveld houdt zijn eigen bediening.
let mapHandmatig = false;
function mapFacts() {
  const open = !!(hooks.mapOpen && hooks.mapOpen());
  if (!open) { if (mapHandmatig) { mapHandmatig = false; delete document.documentElement.dataset.mapPad; } return { open: false }; }
  const root = document.querySelector('.mapview-overlay.open') || document.querySelector('.mapview-overlay');
  const el = document.activeElement;
  const kaart = root && root.querySelector('.mapview-card:not([hidden])');
  return {
    open: true,
    popup: !!(root && root.querySelector('.mv-reispop, .mv-help, .mv-naamkaart:not([hidden])')), // een venster op de kaart houdt zijn eigen bediening
    kaartFocus: !!(kaart && el && kaart.contains(el)),
    zoekveld: !!(el && el.tagName === 'INPUT'),
    handmatig: mapHandmatig,
  };
}
function mapKnop(knop) {
  const r = kaartPadKnop(knop, mapFacts());
  if (!r.afgehandeld) return false;
  mapHandmatig = r.handmatig;
  if (!mapHandmatig && document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); // terug naar de kaart: geen focus meer op een knop
  document.documentElement.dataset.mapPad = mapHandmatig ? KAART_PAD_FOCUS : KAART_PAD_PANNEN;
  return true;
}

// summary (uitklapper) en textarea horen erbij: zonder die twee sloeg de D-pad ze over (de uitleg bij een toestemmingsvinkje, een tekstvak)
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select, textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

// A dialog that has no key handling of its own still works: arrows walk its
// buttons, A clicks the focused one.
function menuFallback(a, ev) {
  if (ev.__gdeGegeten === false ? false : ev.defaultPrevented) return; // input.js houdt pijlen van het pad zelf tegen; telt alleen wat een menu al at (__gdeGegeten)
  const el = document.activeElement;
  // een keuzelijst (<select>) opent niet met een nagebootste toets: A stapt naar de volgende optie, X naar de vorige (controller-review 22-11)
  if ((a === 'enter' || a === ' ' || a === 'delete') && el && el.tagName === 'SELECT') {
    const j = nextSelectIndex([...el.options].map((o) => !o.disabled), el.selectedIndex, a === 'delete' ? -1 : 1);
    if (j >= 0 && j !== el.selectedIndex) {
      el.selectedIndex = j;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return;
  }
  // B in een tekstveld gaat eerst uit het veld (een niveau terug), anders bleef B er dood: het veld houdt zijn eigen toetsen
  if (a === 'escape' && isPadTextField(el)) { leaveTextField(el); return; }
  if ((a === 'enter' || a === ' ') && el && el !== document.body) {
    if (el.matches('button, a, [role="button"], [role="tab"], [role="radio"], summary, input[type="checkbox"]')) el.click();
    return;
  }
  if (!a.startsWith('arrow')) return;
  if (!pijlVerplaatstFocus(kaartPadStand(mapFacts()))) return; // #1545: op de kaart schuift de pijl de kaart (mapview.js), niet de focus
  stepFocus(a);
}

// de bovenste zichtbare kaart: het pauzemenu is zelf een dialoog en staat eerder in de pagina dan een kaart die erbovenop opent
// (Samen-naamkaart, toestemming); zonder dit zocht de D-pad in het menu eronder en bereikte hij de kaart niet (controlleraudit 29-11)
function topDialog() {
  const lijst = [...document.querySelectorAll('[role="dialog"]:not([hidden]), [role="alertdialog"]:not([hidden])')].filter((d) => d.getClientRects().length && !d.closest('[hidden]'));
  return lijst.length ? lijst[lijst.length - 1] : null;
}

// voor de controlleraudit (scripts/qa/controller_dom_audit.page.js): dezelfde terugval, zonder pad en zonder animatiebeelden
export const _menuFallback = (a, ev) => menuFallback(a, ev);

// de focus een stap in een richting: eerst de buur op het scherm, anders door de lijst heen
function stepFocus(a) {
  const el = document.activeElement;
  const scope = topDialog() || (el && el.closest && el.closest('[role="dialog"], [role="alertdialog"]')) || document.body;
  const list = [...scope.querySelectorAll(FOCUSABLE)].filter((b) => b.getClientRects().length && !b.closest('[hidden]'));
  if (!list.length) return;
  const i = list.indexOf(el);
  // eerst de buur in die richting op het scherm, anders door de lijst heen
  const rects = list.map((b) => { const r = b.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  let j = spatialNext(rects, i, a.slice(5));
  if (j < 0) j = i < 0 ? 0 : (i + (a === 'arrowup' || a === 'arrowleft' ? -1 : 1) + list.length) % list.length;
  const next = list[j];
  next.focus({ preventScroll: true });
  next.scrollIntoView({ block: 'nearest' });
}

function leaveTextField(el) {
  stepFocus('arrowup');
  if (document.activeElement === el) stepFocus('arrowdown');
  if (document.activeElement === el) el.blur();
}

const dz = (x, y) => radialDeadzone(x, y, stickDead(), OUTER_DEAD); // #1288: de dode zone is een instelling
function stickDead() { const d = getSettings().padDeadzone; return d >= 0.05 && d <= 0.35 ? d : DEAD; }

function holdStick(k, on) {
  if (on === stickKeys.has(k)) return;
  if (on) stickKeys.add(k); else stickKeys.delete(k);
  if (menuLike()) {
    if (on) { const ev = sendKey('keydown', k, 'pad'); repeatAt['stick-' + k] = performance.now() + REPEAT_DELAY; if (ctx === 'menu') menuFallback(k, ev); } else { sendKey('keyup', k, 'pad'); delete repeatAt['stick-' + k]; }
    return;
  }
  input.padHold(k, on);
}

// hysteresis: a key goes on past STICK_KEY_ON, off below STICK_KEY_OFF
const past = (v, k) => (stickKeys.has(k) ? v > STICK_KEY_OFF : v > STICK_KEY_ON);

function sticks(pad, dt) {
  const map = PAD_MAPS[ctx] || PAD_MAPS.foot;
  const ax = pad.axes || [];
  const [lx, ly] = dz(ax[0] || 0, ax[1] || 0);
  const [rx, ry] = dz(ax[2] || 0, ax[3] || 0);
  const lt = trig(pad, 'lt'), rt = trig(pad, 'rt');
  let axis = [0, 0];
  const mode = ctx === 'menu' && kaartPadStand(mapFacts()) === KAART_PAD_PANNEN ? 'arrows' : map.stick; // #1545: de kaart pant ook diagonaal
  if (mode === 'move') {
    axis = [lx, ly];
    holdStick('w', past(-ly, 'w')); holdStick('s', past(ly, 's'));
    holdStick('a', past(-lx, 'a')); holdStick('d', past(lx, 'd'));
    if (sprintLatch && Math.hypot(lx, ly) < 0.3) sprintLatch = false;
    holdStick('shift', sprintLatch);
  } else if (mode === 'steer') {
    const gas = map.rt === '@gas' ? rt : 0;
    const brake = map.lt === '@brake' ? lt : 0;
    // analog pedals and an expo curve on the steering stick (pedalfeel.js); the keys below keep the raw values
    axis = [stickSteerCurve(lx, getSettings().padSteerCurve), pedalAxis(gas, brake)];
    holdStick('w', past(gas, 'w')); holdStick('s', past(brake, 's'));
    holdStick('a', past(-lx, 'a')); holdStick('d', past(lx, 'd'));
  } else if (mode === 'arrows') {
    holdStick('arrowup', past(-ly, 'arrowup')); holdStick('arrowdown', past(ly, 'arrowdown'));
    holdStick('arrowleft', past(-lx, 'arrowleft')); holdStick('arrowright', past(lx, 'arrowright'));
  } else if (mode === 'nav') {
    // one direction at a time, the stronger one
    const horiz = Math.abs(lx) > Math.abs(ly);
    holdStick('arrowleft', horiz && past(-lx, 'arrowleft')); holdStick('arrowright', horiz && past(lx, 'arrowright'));
    holdStick('arrowup', !horiz && past(-ly, 'arrowup')); holdStick('arrowdown', !horiz && past(ly, 'arrowdown'));
  }
  input.padAxis = axis;
  input.heliAxis = ctx === 'heli' ? heliStick(lx, ly, rt, lt, { curve: getSettings().heliCurve, dood: getSettings().heliDood }) : null; // #1616: analoge heli-stick
  input.padZoom = 0;
  if (menuLike()) {
    // #1545: op de kaart (pannenstand) zoomt de rechterstick: omhoog is inzoomen; mapview.js leest input.padZoom
    const kaartZoom = ctx === 'menu' && kaartPadStand(mapFacts()) === KAART_PAD_PANNEN;
    input.padZoom = kaartZoom ? -ry : 0;
    // right stick scrolls whatever list has the focus
    if (ry && !kaartZoom) {
      let el = document.activeElement;
      while (el && el !== document.body && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
      // 22-11: staat de focus buiten het scrollgebied (bv. op de rail), dan scrolt de stick het eerste zichtbare gebied met meer inhoud
      if (!el || el === document.body) el = [...document.querySelectorAll('.ds-scroll[data-onder="1"], .ds-scroll[data-boven="1"]')].find((e) => e.offsetParent !== null) || null;
      if (el && el !== document.body) el.scrollBy(0, ry * 900 * dt);
    }
    return;
  }
  if (rx || ry) {
    const k = LOOK_PX_PER_S * (getSettings().padLookSensitivity || 1) * dt;
    input.mouse.dx += rx * Math.abs(rx) * k;
    input.mouse.dy += ry * Math.abs(ry) * k * 0.7 * padLookYSign(getSettings().invertPadY);
  }
}

function trig(pad, slot) {
  const idx = PAD_BUTTONS.indexOf(physicalOf(slot));
  const b = pad.buttons[idx];
  return b ? (typeof b.value === 'number' ? b.value : b.pressed ? 1 : 0) : 0;
}

let padBinds = {};
function physicalOf(slot) {
  return physicalButton(padBinds, slot, ctx);
}

function readSlots(pad) {
  const out = {};
  for (let i = 0; i < PAD_BUTTONS.length; i++) {
    const b = pad.buttons[i];
    if (!b) continue;
    const phys = PAD_BUTTONS[i];
    const slot = slotMap[phys] || phys;
    const v = typeof b.value === 'number' ? b.value : 0;
    const was = prevSlots[slot];
    out[slot] = phys === 'lt' || phys === 'rt' ? (was ? v > TRIGGER_OFF : v > TRIGGER_ON) || (b.pressed && v === 0) : !!b.pressed;
  }
  return out;
}

function releaseAll() {
  for (const s of Object.keys(heldAction)) release(s);
  for (const k of [...stickKeys]) holdStick(k, false);
  sprintLatch = false;
  if (input) { input.padAxis = [0, 0]; input.heliAxis = null; input.mouse.down = false; input.mouse.rightDown = false; }
}

function anyInput(pad) {
  for (const b of pad.buttons) if (b && (b.pressed || b.value > 0.3)) return true;
  for (const a of pad.axes) if (Math.abs(a) > 0.45) return true;
  return false;
}

const feelState = makeHapticState();
const feelSnap = { rotor: 1, hp: 0, speed: null, kind: '', ground: '', slip: 0, money: 0, wanted: 0, impact: null, melee: null, kickFov: 0, inVehicle: false };

function vehicleKind(v) {
  return v.isHeli ? 'heli' : v.isPlane ? 'plane' : v.isBoat ? 'boat' : v.isBus ? 'bus' : v.isBike || v.isScooter ? 'bike' : 'car';
}

function playQueued(name, k) {
  const p = eventProfile(name, k, 1);
  rumbleEvent(rumbler, p.strong, p.weak, p.ms, rumbleNow);
}

function watchFeel(dt, now) {
  const w = world;
  const scale = hapticScale({ ...getSettings(), reduceMotion: reducedMotion() });
  // pauze, menu, cutscene, geen pad of Trillen uit: de trilling stopt direct
  if (!w || menuLike() || !active || !(scale > 0) || w.paused || w.uiPaused || playerBusy(w, ['cinematic']).busy) {
    feelState.hp = null; feelState.speed = null; feelState.money = null; stopRumbling(); drainHapticEvents(() => {}); return;
  }
  const sn = feelSnap, me = hoofdspeler(w), v = me && me.inVehicle;
  sn.hp = (w.health || 0) + (w.armor || 0);
  sn.speed = v && Number.isFinite(v.speed) ? v.speed : null;
  sn.kind = v ? vehicleKind(v) : '';
  sn.ground = v ? v.ground || '' : '';
  sn.slip = v && Number.isFinite(v.slipAngle) ? v.slipAngle : 0;
  sn.money = w.money || 0;
  sn.wanted = w.wanted || 0;
  sn.impact = w.lastImpact || null;
  sn.melee = w.lastMeleeHit || null;
  sn.kickFov = w.camKick ? w.camKick.fov || 0 : 0;
  sn.inVehicle = !!v;
  sn.rotor = v && v.isHeli ? (Number.isFinite(v.rotor) ? v.rotor : 1) : 1;
  const o = hapticFrame(feelState, sn, dt, 1); // the mixer applies the user's scale
  rumbleNow = now;
  drainHapticEvents(playQueued);
  driveRumble(rumbler, o, dt, now, scale, rumbleIo);
}

// B (1) or Start (9) on any connected pad: the controller's way to stop the
// benchmark (#159, #379). trailer.js turns this branch on during a benchmark;
// the buttons go nowhere else, so the menu behind the overlay stays still.
// Returns a function that turns the branch off again.
let benchStop = null;
export function onBenchmarkStop(cb) {
  benchStop = cb;
  releaseAll();
  return () => { if (benchStop === cb) benchStop = null; };
}

let lastAxes = null;
const IDLE_POLL_MS = 250;
let lastIdlePoll = -Infinity, padWake = false;
function poll(now) {
  requestAnimationFrame(poll);
  const dt = Math.min(0.05, Math.max(0, (now - (lastT || now)) / 1000));
  lastT = now;
  flushUp(now);
  // zonder verbonden pad hoeft het spel niet elke frame te vragen: 4 Hz (en direct na gamepadconnected)
  if (padIndex < 0 && !active && !padWake && now - lastIdlePoll < IDLE_POLL_MS) return;
  lastIdlePoll = now; padWake = false;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  // coop: speler 1 houdt zijn pad, ook als speler 2 op de andere drukt
  padIndex = pickPad([...pads].filter(Boolean).map((p) => ({ index: p.index, connected: p.connected, active: anyInput(p) })), padIndex, { sticky: !!(world && world.coop) });
  const pad = padIndex >= 0 ? pads[padIndex] : null;
  if (!pad) { if (active) setActive(false); return; }
  const sig = padSignal(pad.buttons, pad.axes, lastAxes);
  lastAxes = Array.from(pad.axes);
  if (sig.busy) notePadActivity(now); // ook een rustige looppas telt: de muis haalt het pad dan niet weg
  if (!active) {
    if (!sig.wake) return; // een knop, of een stick die echt beweegt: een vastzittende stick (drift) wekt het pad niet steeds opnieuw
    setActive(true, pad.id);
  }
  trackVraag(now);
  const nctx = situation.update(context(), now, (c) => ctxAlive(world, c)); // tijdens een treinrit pas na een korte rust (controlsituation.js)
  if (nctx !== ctx) {
    releaseAll();
    closeRadial();
    ctx = nctx;
    refreshSlotMap();
    mapHandmatig = false; delete document.documentElement.dataset.mapPad; // #1545: een nieuwe situatie begint weer in de pannenstand
    document.documentElement.dataset.padCtx = ctx;
    emit();
  }
  const slots = readSlots(pad);
  slotsNu = slots;
  if (capture) {
    for (const i of [...captureBlock]) if (!(pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > TRIGGER_OFF))) captureBlock.delete(i);
    for (let i = 0; i < PAD_BUTTONS.length; i++) {
      const b = pad.buttons[i];
      if (b && (b.pressed || b.value > TRIGGER_ON) && !captureBlock.has(i)) {
        const cb = capture;
        capture = null;
        captureBlock = new Set(pad.buttons.map((x, j) => (x && (x.pressed || x.value > TRIGGER_OFF) ? j : -1)).filter((j) => j >= 0));
        cb(nintendoSwap(PAD_BUTTONS[i], family)); // opgeslagen als vóór de Nintendo-wissel
        break;
      }
    }
    for (const s of Object.keys(slots)) prevSlots[s] = slots[s];
    return;
  }
  // buttons still held from a capture do nothing until they are let go
  if (captureBlock.size) {
    for (const i of [...captureBlock]) if (!(pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > TRIGGER_OFF))) captureBlock.delete(i);
    for (const s of Object.keys(slots)) prevSlots[s] = slots[s];
    if (captureBlock.size) return;
  }
  // benchmark (#379): B or Start stops the run; no other input reaches the game
  if (benchStop) {
    const stop = (slots.b && !prevSlots.b) || (slots.start && !prevSlots.start);
    for (const s of Object.keys(slots)) prevSlots[s] = slots[s];
    if (stop) { const cb = benchStop; benchStop = null; cb(); }
    return;
  }
  if (radialIsOpen()) {
    // een wiel dat niet door deze knoppen openging (het zenderwiel na N vasthouden): eerst alles loslaten wat nog ingedrukt staat
    if (!radialSeen) releaseAll();
    radialSeen = true;
    if (wheelCtx()) { wheelFrame(slots, pad, now); return; }
    closeRadial();
  }
  radialSeen = false;
  for (const s of PAD_BUTTONS) {
    const on = !!slots[s];
    if (s === 'view' && wheelCtx()) { viewButton(on, !!prevSlots[s], now); prevSlots[s] = on; continue; }
    if (on && !prevSlots[s]) press(s);
    else if (!on && prevSlots[s]) release(s);
    else if (on && repeatAt[s] && now >= repeatAt[s] && heldAction[s]) {
      repeatAt[s] = now + REPEAT_EVERY;
      const ev = sendKey('keydown', heldAction[s], 'pad', { repeat: true });
      menuFallback(heldAction[s], ev);
    }
    prevSlots[s] = on;
  }
  for (const [k, at] of Object.entries(repeatAt)) {
    if (!k.startsWith('stick-') || now < at) continue;
    repeatAt[k] = now + REPEAT_EVERY;
    const key = k.slice(6);
    const ev = sendKey('keydown', key, 'pad', { repeat: true });
    menuFallback(key, ev);
  }
  sticks(pad, dt);
  watchFeel(dt, now);
}

// hooks: { menuOpen, phoneOpen, pauseOpen, mapOpen } from main.js
export function initGamepad(inp, w, h = {}) {
  if (typeof window === 'undefined' || input) return;
  input = inp;
  inp.padReset = () => { if (active) releaseAll(); }; // input.reset() laat ook de toetsherhaling en heldAction van de controller los
  world = w;
  hooks = h;
  const activeCtx = () => bindContextFor(context());
  if (!inp.getContext) inp.getContext = activeCtx;
  setContextProvider(activeCtx);
  onSettingsChange((st, key) => {
    if (!key || key === 'padBinds') { padBinds = { ...st.padBinds }; refreshSlotMap(); }
    if (key === 'hintSource') { family = layoutFor(currentPad() && currentPad().id); refreshSlotMap(); document.documentElement.dataset.pad = family; emit(); }
    if (key === 'padLayout' && active) { family = layoutFor(currentPad() && currentPad().id); refreshSlotMap(); document.documentElement.dataset.pad = family; emit(); }
  });
  // real keys, clicks, mouse sweeps and touches are noticed by inputdevice.js; they hand the hints back
  onDeviceChange((d) => { if (d !== 'pad' && active) setActive(false); });
  inp.onRealKey = () => noteDevice('kb');
  window.addEventListener('gamepadconnected', () => { padWake = true; });
  window.addEventListener('gamepaddisconnected', () => {
    if (currentPad()) return;
    const wasActief = active;
    setActive(false);
    // P28: de controller was de bediening: het spel pauzeert en zegt waarom (main.js padLost opent het pauzemenu)
    if (padWegPauzeert({ wasActief, gestart: started(), menuOpen: !!(hooks.menuOpen && hooks.menuOpen()), andereControllerNog: false }) && hooks.padLost) hooks.padLost(PAD_WEG_TEKST);
  });
  // #1297: input.reset() empties padKeys on focus loss; let go of the stick keys here as well, so a stick still pushed
  // after Alt-Tab presses its W/A/S/D again on the next poll instead of staying 'held' in stickKeys without a key down
  const lose = () => { stopRumbling(); if (active) releaseAll(); };
  window.addEventListener('blur', lose);
  if (typeof document.addEventListener === 'function') document.addEventListener('visibilitychange', () => { if (document.hidden) lose(); });
  document.documentElement.dataset.padCtx = ctx;
  setRadialRunner(playWheelItem);
  initActionRadialUi();
  requestAnimationFrame(poll);
}


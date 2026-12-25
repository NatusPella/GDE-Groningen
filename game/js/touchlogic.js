import { hoofdspeler } from './players.js';
import { gastStuurVoertuig } from './multiplayermeerijcam.js'; // een gast achter het stuur (F3b)
// Touch controls, the pure part (touch.js has the DOM): detecting a touch
// device, the virtual stick, camera swipes and which on-screen buttons a
// situation gets. The buttons are the controller's slots (controls.js
// PAD_MAPS), so touch drives exactly the actions the gamepad and keyboard do.
import { PAD_MAPS, GAME_PAD_CTX, tokenKey, coopVraag, WHEEL_ITEMS } from './controls.js';
import { playerBusy } from './busy.js';
import { uiScaleFor, hudEdge } from './hudlook.js';

// A phone or tablet: a coarse primary pointer that can't hover, or touch
// points without a fine pointer. A laptop with a touchscreen keeps a mouse.
export function detectTouch({ maxTouchPoints = 0, coarse = false, fine = false, hover = false, forced = null } = {}) {
  if (forced === true || forced === false) return forced;
  if (coarse && !hover) return true;
  return maxTouchPoints > 0 && !fine;
}

const STICK_DEAD = 0.15;
export const STICK_RADIUS = 56;

// Where the thumb is compared with where the stick was planted: a vector
// with length 0-1, dead zone removed, pushed past the radius = full tilt.
export function stickVector(origin, pos, radius = STICK_RADIUS, dead = STICK_DEAD) {
  const dx = pos.x - origin.x, dy = pos.y - origin.y;
  const m = Math.hypot(dx, dy);
  if (!(m > 0) || !(radius > 0)) return [0, 0];
  const raw = Math.min(1, m / radius);
  if (raw < dead) return [0, 0];
  const k = ((raw - dead) / (1 - dead)) / m;
  return [dx * k, dy * k];
}

// The stick drawn where the thumb is: the knob stays inside the ring.
export function knobOffset(origin, pos, radius = STICK_RADIUS) {
  const dx = pos.x - origin.x, dy = pos.y - origin.y;
  const m = Math.hypot(dx, dy);
  if (m <= radius || m === 0) return { x: dx, y: dy };
  return { x: (dx / m) * radius, y: (dy / m) * radius };
}

// A camera swipe in px becomes the mouse motion the camera already takes.
export function lookDelta(prev, cur, sensitivity = 1) {
  return [(cur.x - prev.x) * 1.6 * sensitivity, (cur.y - prev.y) * 1.6 * sensitivity];
}

// Which stick keys to hold for a stick tilt, with hysteresis like gamepad.js.
const ON = 0.5, OFF = 0.35;
export function stickKeys(vec, held = new Set()) {
  const [x, y] = vec;
  const past = (v, k) => (held.has(k) ? v > OFF : v > ON);
  const out = new Set();
  if (past(-y, 'w')) out.add('w');
  if (past(y, 's')) out.add('s');
  if (past(-x, 'a')) out.add('a');
  if (past(x, 'd')) out.add('d');
  return out;
}

const LABELS = {
  ' ': { foot: 'Spring', minigame: 'Spring', vehicle: 'Handrem', vehicleManual: 'Handrem', skutsje: 'Handrem', heli: 'Omhoog', plane: 'Omhoog', pigeon: 'Vlieg', train: 'Noodrem', foodtruck: 'OK', klokken: 'Start', voetbal: 'Schiet', cutscene: 'Overslaan', film: 'Overslaan' },
  // #502: in de kist is Ctrl de neus omlaag; zonder deze regel viel de daalknop van de aanraakbediening helemaal weg
  control: { heli: 'Omlaag', plane: 'Omlaag', pigeon: 'Pikken', foot: 'Bukken', minigame: 'Bukken', voetbal: 'Tackle' },
  // #502: in een vliegtuig is E het roer rechts (planecontrol.js) en Q het roer links, geen "Gebruik" of "Achterom";
  // in de bus heten de bumpers Deuren (O) en Knielen (K), precies zoals de hint ze noemt
  e: { _: 'Gebruik', voetbal: 'Lange pass', pannenkoek: 'Appel', klokken: 'Volgend', plane: 'Roer rechts' }, f: { _: 'Instappen', voetbal: 'Pass', plane: 'Eruit' }, h: 'Toeter', l: 'Sirene', q: { _: 'Achterom', voetbal: 'Wissel', pannenkoek: 'Stroop', klokken: 'Vorig', plane: 'Roer links' }, n: { _: 'Radio', coopvraag: 'Nee' }, m: 'Kaart', o: { _: 'Overslaan', bus: 'Deuren', train: 'Deuren' }, k: { _: 'Kusje', bus: 'Knielen', train: 'Waak', plane: 'Kleppen' },
  // #495: de twee acties die het pad erbij kreeg, zodat de knop op aanraakbediening ook een naam heeft
  i: { _: 'Hengelen', skutsje: 'Hengelen', vehicle: 'Hengelen' }, t: { _: 'Hef', train: 'Rondlopen', vehicle: '', bike: '', motorbike: '' }, b: 'Bij de groep',
  // #151: dezelfde toets doet op de trekker iets anders dan op de grond, en J heet bij een vraag van Samen spelen geen
  // koppeling maar "Ja": de knop zegt wat hij daar doet, net als op het pad en in de hintregel van het spel
  x: { _: 'Mens', trekker: 'Ontkoppelen' }, g: { _: 'Dienst', trekker: 'Aftakas', plane: 'Gestel' }, j: { _: 'Koppeling', coopvraag: 'Ja' },
  // #502: Shift remt in een vliegtuig op de baan; "Rennen" zou daar niets betekenen. V is de filmcamera, maar in de
  // kist is een filmknop tussen de vliegknoppen alleen maar verwarrend: daar dus geen knop.
  shift: { _: 'Rennen', voetbal: 'Sprint', plane: 'Rem', vehicle: '', vehicleManual: '', bus: '', bike: 'Sprint', motorbike: 'Wheelie' }, tab: 'Doel', c: 'Koer', v: { _: 'Film', plane: '' }, r: { _: 'Lak', pannenkoek: 'Kaas', trekker: 'Tanken' }, z: 'Zeil vieren', '[': 'Links', ']': 'Rechts', p: 'Alarm',
  backspace: { _: 'Stop', vliegschool: 'Terug' }, ',': 'Lager', '.': 'Hoger', s: 'Rem', w: { _: 'Gas', pannenkoek: 'Spek', train: 'Trek' },
  // #151: de vliegschool (#397) leest Enter en de pijlen; de balk noemt ze zoals ze daar werken
  enter: 'Kies', arrowup: 'Vorige', arrowdown: 'Volgende', arrowleft: 'Links', arrowright: 'Rechts',
  // #978: de klimtoren heeft per hand een eigen knop (A links, D rechts). Zonder regel hier vielen
  // beide knoppen op aanraakbediening weg en deed de stick niets, want die staat daar op 'none'.
  a: { _: 'Links', klimtoren: 'Linkerhand' }, d: { _: 'Rechts', klimtoren: 'Rechterhand' },
  '@fire': 'Vuur', '@aim': 'Richt', '@gas': 'Gas', '@brake': 'Rem', '@wheel+': 'Wapen', '@wheel-': 'Wapen',
};

// (t in een auto, op een fiets of een motor: leeg. T is daar alleen het zinnenwiel van Samen spelen; de hef hoort bij de trekker, F4o.)
export function labelFor(ctx, action) {
  const l = LABELS[action];
  if (l && typeof l === 'object') return l[ctx] ?? l._ ?? '';
  return l || (/^[0-9]$/.test(action) ? action : '');
}

// The face of a touch button (#427): line icons in the HUD's own style (24x24,
// currentColor stroke, round caps), keyed by the Dutch label the button shows.
// The label stays on the button as text and as aria-label; only the numbers of
// the pancake pans have no icon, because the number is the clearest sign there.
const ICONS = {
  Spring: '<path d="M4 19c2.5-1 4-6.5 8-6.5s5.5 5.5 8 6.5"/><path d="M12 9V3"/><path d="M9 6l3-3 3 3"/>',
  Omhoog: '<path d="M12 20V4"/><path d="M6.5 9.5L12 4l5.5 5.5"/>',
  Omlaag: '<path d="M12 4v16"/><path d="M6.5 14.5L12 20l5.5-5.5"/>',
  Vlieg: '<path d="M12 21V8"/><path d="M8 12l4-4 4 4"/><path d="M4 18l4-2M20 18l-4-2"/>',
  Handrem: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.2"/><path d="M12 4v3M12 17v3"/>',
  Rem: '<circle cx="10" cy="12" r="6"/><path d="M16 5v14"/><path d="M16 8h4M16 16h4"/>',
  Achteruit: '<path d="M12 4v13"/><path d="M6.5 12.5L12 18l5.5-5.5"/><path d="M5 21h14"/>',
  Noodrem: '<path d="M8.5 3.5h7l5 5v7l-5 5h-7l-5-5v-7z"/><path d="M12 7.5v5.5M12 16.5v.5"/>',
  Stop: '<rect x="5" y="5" width="14" height="14" rx="3"/>',
  Start: '<path d="M8 4.5l11 7.5-11 7.5z"/>',
  Overslaan: '<path d="M5 5l9 7-9 7z"/><path d="M19 5v14"/>',
  Volgend: '<path d="M5 5l9 7-9 7z"/><path d="M19 5v14"/>',
  Vorig: '<path d="M19 5l-9 7 9 7z"/><path d="M5 5v14"/>',
  Vuur: '<circle cx="12" cy="12" r="7"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/><circle cx="12" cy="12" r="1.2"/>',
  Richt: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>',
  Wapen: '<path d="M3.5 8.5h14.5V12h-4.5l-2 5h-3.5l1.5-5H3.5z"/><path d="M18 9h2.5v2.5H18"/>',
  Bukken: '<path d="M4 5.5h16"/><path d="M12 9v7"/><path d="M8 12.5l4 4 4-4"/>',
  Gebruik: '<path d="M9 12V6a1.5 1.5 0 0 1 3 0v5"/><path d="M12 11V5a1.5 1.5 0 0 1 3 0v6"/><path d="M15 11V7a1.5 1.5 0 0 1 3 0v6c0 4-2.5 7-6 7h-1c-2 0-3.3-1-4.2-2.8L5 12.6a1.6 1.6 0 0 1 2.9-1.3L9 14"/>',
  Instappen: '<path d="M14 4h5v16h-5"/><path d="M4 12h9"/><path d="M9.5 8l4 4-4 4"/>',
  Sprint: '<circle cx="15" cy="4.5" r="2"/><path d="M13.5 7.5 10 12l3 4-2 5"/><path d="M10 12l4 3 2 5"/><path d="M13 8.5l-4 1-2 3"/><path d="M12.5 9l4 1 3-2.5"/><path d="M3 8h4M2 12h4"/>',
  Wheelie: '<circle cx="6" cy="17" r="3.5"/><circle cx="18.5" cy="11" r="3.5"/><path d="M6 17l6-1 4-5"/><path d="M12 16l-1.5-6H8"/>',
  Rennen: '<circle cx="15" cy="4.5" r="2"/><path d="M13.5 7.5 10 12l3 4-2 5"/><path d="M10 12l4 3 2 5"/><path d="M13 8.5l-4 1-2 3"/><path d="M12.5 9l4 1 3-2.5"/>',
  Kusje: '<path d="M12 20s-7-4.5-7-9a3.5 3.5 0 0 1 7-1 3.5 3.5 0 0 1 7 1c0 4.5-7 9-7 9z"/>',
  Kaart: '<path d="M3 6.5l6-2 6 2 6-2v13l-6 2-6-2-6 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
  Radio: '<circle cx="12" cy="12" r="2.5"/><path d="M7.5 7.5a6.5 6.5 0 0 0 0 9M16.5 7.5a6.5 6.5 0 0 1 0 9"/><path d="M4.5 4.5a10.5 10.5 0 0 0 0 15M19.5 4.5a10.5 10.5 0 0 1 0 15"/>',
  Lak: '<path d="M12 3.5c3.5 4.2 6 7.5 6 10.5a6 6 0 0 1-12 0c0-3 2.5-6.3 6-10.5z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  Appel: '<path d="M12 7.5c-1.2-1.8-3.2-2.2-4.3-1.2-2.2 2-1.2 6.8 1 9.9 1 1.4 2 2 3.3 2s2.3-.6 3.3-2c2.2-3.1 3.2-7.9 1-9.9-1.1-1-3.1-.6-4.3 1.2z"/><path d="M12 7.5V4"/><path d="M12 4c1-1.4 2.4-1.8 3.4-1.4"/>',
  Stroop: '<path d="M9.5 3h5v3l2 3.5V19a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V9.5L9.5 6z"/><path d="M8.5 13.5h7"/>',
  Kaas: '<path d="M3 16.5l9-8.5h9v8.5z"/><circle cx="15" cy="12.5" r="1"/><circle cx="18.5" cy="14.5" r=".9"/>',
  Spek: '<path d="M3 9c3.5-3 6.5 3 10 0s4.5-3 8 0"/><path d="M3 15c3.5-3 6.5 3 10 0s4.5-3 8 0"/>',
  Koer: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 8l9 6 9-6"/>',
  Pikken: '<path d="M8 4h8l-4 8z"/><path d="M12 12v4"/><path d="M4 20h16"/>',
  Achterom: '<path d="M8 20V10a4 4 0 0 1 8 0v3"/><path d="M12.5 13.5L16 17l3.5-3.5"/>',
  Mens: '<circle cx="12" cy="5" r="2.5"/><path d="M12 8v7M12 15l-3 6M12 15l3 6M7 10l5-1 5 1"/>',
  Dienst: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',
  'Zeil vieren': '<path d="M4 17h16l-2 4H6z"/><path d="M12 3v14"/><path d="M12 4l6 10h-6z"/>',
  Waak: '<path d="M13 8h7l-2 4h-5z"/><circle cx="8" cy="12" r="5"/><path d="M8 7V5"/>',
  Deuren: '<rect x="5.5" y="3" width="13" height="18" rx="1"/><path d="M12 3v18"/><path d="M15 12v.5M9 12v.5"/>',
  Trek: '<path d="M5 20h14"/><path d="M8 20l7-13"/><circle cx="16" cy="5.5" r="2"/>',
  Toeter: '<path d="M4 10v4h3.5L12 18V6L7.5 10z"/><path d="M15.5 9.5a4 4 0 0 1 0 5M18.5 6.5a8 8 0 0 1 0 11"/>',
  Gas: '<path d="M3.5 17a8.5 8.5 0 0 1 17 0"/><path d="M12 17l4.5-6"/><circle cx="12" cy="17" r="1.4"/>',
  Hoger: '<path d="M6 13.5l6-6 6 6"/><path d="M6 19l6-6 6 6"/>',
  Lager: '<path d="M6 5l6 6 6-6"/><path d="M6 10.5l6 6 6-6"/>',
  // #978: de twee handen van de klimtoren; een pijl per kant, net als de D-pad
  Linkerhand: '<path d="M20 12H4"/><path d="M9 7l-5 5 5 5"/>',
  Rechterhand: '<path d="M4 12h16"/><path d="M15 7l5 5-5 5"/>',
  Alarm: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>',
  Film: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 10l6-3v10l-6-3z"/>',
  Links: '<path d="M20 12H4"/><path d="M9 7l-5 5 5 5"/>',
  Rechts: '<path d="M4 12h16"/><path d="M15 7l5 5-5 5"/>',
  // #502: de knoppen van de bus (knielen) en het vliegtuig (kleppen, gestel, roer) in dezelfde lijnstijl
  Knielen: '<path d="M12 3.5v8"/><path d="M8.5 8L12 11.5 15.5 8"/><path d="M3 17.5h18"/><path d="M6 20.5h12"/>',
  Kleppen: '<path d="M3 17h18"/><path d="M6 17l2-7"/><path d="M12 17l2-7"/><path d="M18 17l2-7"/>',
  Gestel: '<circle cx="12" cy="16.5" r="3.5"/><path d="M12 13V7"/><path d="M7 7h10"/>',
  'Roer links': '<path d="M19 9H7"/><path d="M11 5L7 9l4 4"/><path d="M5 18h14"/>',
  'Roer rechts': '<path d="M5 9h12"/><path d="M13 5l4 4-4 4"/><path d="M5 18h14"/>',
  OK: '<path d="M4.5 12.5l5 5L19.5 6.5"/>',
  // #151: de vliegschool kiest met A (Enter)
  Kies: '<path d="M4.5 12.5l5 5L19.5 6.5"/><path d="M20 4l-9 9"/>',
  Koppeling: '<path d="M9.5 14.5l5-5"/><path d="M7 12l-1.5 1.5a3.5 3.5 0 0 0 5 5L12 17"/><path d="M17 12l1.5-1.5a3.5 3.5 0 0 0-5-5L12 7"/>',
  // #151: de knoppen van de nieuwe situaties (vraag, hengelen, trekker) hebben dezelfde lijnstijl als de rest
  Ja: '<path d="M4.5 12.5l5 5L19.5 6.5"/>',
  Nee: '<path d="M6 6l12 12"/><path d="M18 6L6 18"/>',
  Ontkoppelen: '<path d="M9.5 14.5l5-5"/><path d="M6.5 6.5l-2 2a3.5 3.5 0 0 0 5 5l2-2"/><path d="M17.5 17.5l2-2a3.5 3.5 0 0 0-5-5l-2 2"/><path d="M4 20L20 4"/>',
  Aftakas: '<circle cx="9" cy="15" r="4"/><path d="M12 12l7-7"/><path d="M16 5h3v3"/>',
  Tanken: '<path d="M6 20V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v15"/><path d="M4 20h12"/><path d="M14 9h3a2 2 0 0 1 2 2v6a1.5 1.5 0 0 0 3 0V9l-2-2"/><path d="M7 8h5"/>',
  Hengelen: '<path d="M5 21c0-9 3.5-16 8-16 3 0 5 2.5 5 6 0 2.6-1.6 4.5-4 4.5"/><path d="M13.5 15.5l.5 3"/><path d="M14 18.5a1.6 1.6 0 1 1-3 .4"/>',
  Sirene: '<rect x="4" y="12" width="16" height="5" rx="2"/><path d="M7 12c0-3 1-5 5-5s5 2 5 5"/><path d="M2 15l2-3M22 15l-2-3"/>',
  Doel: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1"/>',
  Pauze: '<path d="M9 5v14M15 5v14"/>',
  Meer: '<path d="M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01"/>',
};

// The inner SVG of the icon for a button label ('' when the button keeps text).
export function iconFor(label) {
  return ICONS[label] || '';
}

export const TOUCH_ICONS = ICONS;

// Phosphor (icons.js, ADR 0041): waar een knoplabel een duidelijke betekenis heeft staat die hier; de overige
// knoppen houden hun eigen tekening hierboven. Betekenisnamen, geen bestanden.
const PH_TOUCH = {
  Spring: 'pijl_omhoog', Omhoog: 'pijl_omhoog', Omlaag: 'pijl_omlaag', Hoger: 'pijl_omhoog', Lager: 'pijl_omlaag', Vlieg: 'vliegtuig',
  Stop: 'stop', Start: 'afspelen', Overslaan: 'vooruit', Volgend: 'vooruit', Vuur: 'doel', Doel: 'doel', Richt: 'oog', Gebruik: 'hand',
  Rennen: 'rennen', Sprint: 'rennen', Kusje: 'hart', Kaart: 'kaart', Routepunt: 'kaart', Radio: 'muziek', Zenders: 'koptelefoon', Eten: 'eten', Tanken: 'brandstof', Hengelen: 'vis', Sirene: 'politie',
  Achteruit: 'pijl_omlaag', Pauze: 'pauze', Meer: 'rooster', Alarm: 'waarschuwing', Noodrem: 'waarschuwing', Toeter: 'geluid', Gas: 'toerental', Film: 'camera',
  OK: 'vinkje', Ja: 'vinkje', Kies: 'vinkje', Nee: 'kruis', Dienst: 'schild', Links: 'pijl_links', Rechts: 'pijl_rechts',
  Linkerhand: 'pijl_links', Rechterhand: 'pijl_rechts', Mens: 'speler', 'Zeil vieren': 'zeilboot',
};
export const phIconFor = (label) => PH_TOUCH[label] || '';

// The right thumb gets the actions, the left thumb (next to the stick) the
// sprint and brake extras.
const RIGHT = ['a', 'b', 'x', 'y', 'rt'];
const LEFT = ['lt', 'ls', 'lb'];
const TOUCH_SLOTS = [...RIGHT, ...LEFT, 'rb'];

// #502: een situatie mag de volgorde van de plekken zelf bepalen. Het vliegtuig deed dat niet en had daardoor geen
// "Roer links" op het scherm: Q stond in geen enkele plek, want de D-pad droeg daar Overslaan en Stop. In de kist is
// de ruit van de rechterduim de plek van het roer: links en rechts het roer (Q en E, dezelfde toetsen als op het pad
// en het toetsenbord), boven en onder de neus. Deze volgorde vult die ruit; de D-pad-plekken staan dus vóór de
// gezichtsknoppen. Het gestel schuift naar de vijfde, hoge plek en blijft met één aanraking bereikbaar.
// #850: de eerste plek van de ruit (SPOTS_RIGHT) is de buitenste, dus Roer rechts komt eerst en Roer links staat links.
const SLOT_ORDER = { plane: ['right', 'a', 'b', 'left', 'x'] };
// En aan welke kant zo'n plek staat: de D-pad van de kist hoort bij de duim van de rechterhand, want die stuurt daar
// het roer (de linkerduim houdt de stick).
// Y is uitstappen (F, #1664): de rechter ruit heeft vijf plekken en zit met het roer vol, dus die knop staat bij de linkerduim.
const SLOT_SIDE = { plane: { left: 'right', right: 'right', y: 'left' } };

// [{ slot, action, label, side }] for a situation; slots without a Dutch
// label (or no action) are left out so the screen stays quiet.
// Situations where the stick must send no keys (W/S/A/D are game keys there).
export const stickless = (ctx) => (PAD_MAPS[padCtx(ctx)] || {}).stick === 'none';
// Situaties die alleen de aanraakbediening kent (de fiets en de motor, 29-11): dezelfde indeling als het voertuig van het pad,
// met eigen labels (Sprint, Wheelie) in plaats van een Rennen-knop die in een auto niets doet.
const TOUCH_BASE = { bike: 'vehicle', motorbike: 'vehicle' };
export const padCtx = (ctx) => TOUCH_BASE[ctx] || ctx;
// De stick stuurt (alleen zijwaarts) in alle voertuigsituaties; gas en rem zijn knoppen.
export const stickSteers = (ctx) => (PAD_MAPS[padCtx(ctx)] || {}).stick === 'steer';

export function touchPlan(ctx) {
  // a cutscene: one button, held (Space) like the hold-to-skip of the keyboard
  if (ctx === 'cutscene') return [{ slot: 'a', action: ' ', label: 'Overslaan', side: 'right' }];
  const map = PAD_MAPS[padCtx(ctx)] || PAD_MAPS.foot;
  // De volgorde van de plekken: standaard de vaste rij, voor een situatie met een eigen ruit (het vliegtuig) eerst
  // haar eigen plekken en daarna de rest, zodat geen enkele knop verdwijnt.
  const order = SLOT_ORDER[ctx];
  const slots = order ? [...order, ...TOUCH_SLOTS.filter((s) => !order.includes(s))] : TOUCH_SLOTS;
  const sideOf = (slot) => (SLOT_SIDE[ctx] || {})[slot] || (RIGHT.includes(slot) ? 'right' : 'left');
  const out = [];
  const seen = new Set();
  for (const slot of slots) {
    const action = map[slot];
    if (action == null) continue;
    const label = labelFor(ctx, action);
    if (!label) continue;
    // '@wheel+' and '@wheel-' would be the same button twice
    const id = action.startsWith('@wheel') ? '@wheel' : action;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ slot, action, label, side: sideOf(slot) });
  }
  return out;
}

// Button spots from the bottom corner they sit in, in px before the layout
// scale: [offset from the side, from the bottom]. Right: a diamond for the four
// face buttons and one high up for the gas; left: a 2x2 block next to the stick.
// #502: de linkerknop van de ruit stond op 184 en kwam met een lang label ("Roer rechts") in portret tegen de
// minimap aan; 170 houdt ook een label van elf letters vrij van de kaart (touch_situaties_test rekent dat op tien
// schermen na).
export const SPOTS_RIGHT = [[24, 110], [104, 40], [104, 180], [170, 110], [30, 226]];
export const SPOTS_LEFT = [[24, 40], [24, 120], [124, 40], [124, 120]];
export const BTN_H = 64;
export const MIN_BTN_PX = 48;
// #826 (29-11: 48 px, de maat van een duim): de knoppen zijn nooit kleiner dan 48 px, ook als de HUD-schaal lager is.
export function touchScale({ width, height }) {
  const s = touchLayout({ width, height }).scale;
  return Math.max(s, MIN_BTN_PX / BTN_H, MIN_BTN_PX / PAUSE_BTN.size, MIN_BTN_PX / MORE_BTN.size);
}
// #1656: de speler maakt de knoppen groter of doorzichtiger (Instellingen > Besturing > Aanraken). Pure keuzes; touch.js zet er
// CSS-variabelen van (--t-grootte, --t-doorzicht) en schaalt de knoppen mee. Lokaal per speler.
export const TOUCH_GROOTTE = Object.freeze({ normaal: 1, groot: 1.2, extra: 1.4 });
export const TOUCH_DOORZICHT = Object.freeze({ normaal: 1, helder: 0.75, zacht: 0.5 });
export const TOUCH_GROOTTE_KEUZES = Object.freeze(Object.keys(TOUCH_GROOTTE));
export const TOUCH_DOORZICHT_KEUZES = Object.freeze(Object.keys(TOUCH_DOORZICHT));
export const touchGrootteFactor = (k) => (Object.hasOwn(TOUCH_GROOTTE, k) ? TOUCH_GROOTTE[k] : 1);
export const touchDoorzichtAlpha = (k) => (Object.hasOwn(TOUCH_DOORZICHT, k) ? TOUCH_DOORZICHT[k] : 1);
export const BTN_MIN_W = 64;
// pause and "Meer" share the top row at the right edge: [offset from the side, size]
export const PAUSE_BTN = { right: 10, top: 10, size: 64 };
export const MORE_BTN = { right: 74, top: 10, size: 64 };

// Where each button of a situation goes: [{ b, spot, side }]. A situation with
// more buttons on a side than that side has spots gets none for the surplus
// (touch_test.mjs checks that no plan runs out).
export function touchPlacement(ctx) {
  const out = [];
  let r = 0, l = 0;
  for (const b of touchPlan(ctx)) {
    const spot = b.side === 'right' ? SPOTS_RIGHT[r++] : SPOTS_LEFT[l++];
    if (spot) out.push({ b, spot, side: b.side });
  }
  return out;
}

// Wat de balk van een situatie tekent: de knoppen met hun plek en de extra's achter "Meer". In de menu-situatie
// geen van beide (#151): dat is het wachtscherm van Samen spelen (coophold.js), een dialoog boven de aanraaklaag
// waarvan de speler de knoppen zelf aanraakt. De menukaart levert hier alleen toetsen op die niets met spelen te
// maken hebben (Q, E en de tabbladen), en die horen niet onder dat venster te hangen. Pauze tekent touch.js zelf.
export function touchBar(ctx) {
  if (ctx === 'menu') return { plan: [], more: [] };
  return { plan: touchPlacement(ctx), more: touchMore(ctx) };
}

// Where the HUD puts the minimap (hud_panel.css zone F: --hud-edge and --mm-size
// by screen size, bottom 46, all times the HUD scale) in screen px. The left
// buttons stay clear of it: beside it on a wide screen, above it on a portrait one.
// De rand is die van de HUD zelf (hudEdge, door hud_panel.js op #hud gezet): hij groeit met de schermmaat en op een breed scherm (een telefoon
// van 844x390) komt er extra marge bij. Met de vaste 24 of 46 px lag RENNEN op de minimap. marge en auto zijn de instellingen van de speler
// (hudMarge, hudAutoBreed); zonder opgave geldt de standaard.
export function hudMinimap({ width, height, marge = 'normaal', auto = true }) {
  const small = height <= 640 || width <= 760;
  const mm = small ? 190 : 250;
  const ui = uiScaleFor(width, height, 1, true);
  const edge = hudEdge(width, height, ui, marge, auto);
  return { x: edge * ui, y: height - (46 + mm) * ui, w: mm * ui, h: mm * ui };
}

// How far the left buttons move, in button units (before the layout scale):
// right: past the minimap; up: over it (portrait).
export function leftOffset({ width, height, marge, auto }) {
  const m = hudMinimap({ width, height, marge, auto });
  const s = touchScale({ width, height });
  if (height > width) return { right: 0, up: Math.max(0, Math.ceil((height - m.y + 8) / s - SPOTS_LEFT[0][1])) };
  return { right: Math.max(0, Math.ceil((m.x + m.w + 8) / s - SPOTS_LEFT[0][0])), up: 0 };
}

// De strook die de linkerbalk in portret boven de minimap inneemt, in
// schermpixels vanaf de onderkant van het scherm: de bovenkant van de hoogste
// kolom (de tweede rij plekken). hud_panel.css schuift de straatnaam en de
// prestaties van de linkerkolom erbovenlangs, zodat de knoppen geen HUD-tekst
// afdekken (#463: op 360x800 lag RENNEN op BINNENSTAD). In landschap staat de
// balk naast de kaart en is er geen strook nodig.
export function leftStrip({ width, height, marge, auto }) {
  if (height <= width) return 0;
  return Math.ceil((SPOTS_LEFT[1][1] + BTN_H + leftOffset({ width, height, marge, auto }).up) * touchScale({ width, height }));
}

// De veilige randen (notch, thuisbalk, afgeronde hoeken) in schermpixels { left, right, top, bottom }, omgerekend naar
// knopeenheden (delen door de knopzoom): de knoppen schuiven er in touch.js en touchRects evenveel voor op. Onbekend of
// onzin (negatief, NaN) telt als 0.
export function safeUnits(safe, scale = 1) {
  const k = scale > 0 ? 1 / scale : 1;
  const u = (v) => (Number.isFinite(v) && v > 0 ? Math.ceil(v * k) : 0);
  const sf = safe || {};
  return { left: u(sf.left), right: u(sf.right), top: u(sf.top), bottom: u(sf.bottom) };
}

// Screen rectangles (px) of everything in the touch layer for a situation on a
// screen of width x height: buttons (zoomed by the layout scale, like btnHost),
// pause and, when the situation has extras, "Meer".
export function touchRects(ctx, { width, height, safe }) {
  const s = touchScale({ width, height });
  const sf = safeUnits(safe, s);
  const off = leftOffset({ width, height });
  const bar = touchBar(ctx);
  const rects = bar.plan.map(({ b, spot, side }) => {
    const w = Math.max(BTN_MIN_W, Math.round(b.label.length * 8.5 + 20));
    const x = side === 'right' ? width - (spot[0] + sf.right + w) * s : (spot[0] + sf.left + off.right) * s;
    return { name: b.label, x, y: height - (spot[1] + sf.bottom + (side === 'left' ? off.up : 0) + BTN_H) * s, w: w * s, h: BTN_H * s };
  });
  const top = (o, name) => ({ name, x: width - (o.right + sf.right + o.size) * s, y: (o.top + sf.top) * s, w: o.size * s, h: o.size * s });
  rects.push(top(PAUSE_BTN, 'II'));
  if (bar.more.length) rects.push(top(MORE_BTN, 'Meer'));
  return rects;
}

// Whether on-screen touches count as game input at all: taps on menus and
// the phone must stay plain clicks.
export function touchUiActive({ started, menuOpen }) {
  return !!started && !menuOpen;
}

// The PAD_MAPS situation for the world right now (the same choice
// gamepad.js makes), so touch buttons follow what the player is doing.
// `hengel`: staat de hengelhint van prompts.js onderin? Die hint is DOM en
// daarom geen wereldveld: touch.js (dat de DOM heeft) geeft hem mee, net als
// gamepad.js zijn eigen hengelHint() gebruikt. Zo kiest de aanraakbediening in
// dezelfde gevallen dezelfde indeling als de controller (#151): de coopvraag,
// het wachtscherm, de bijbaanpanelen, het hengelen en de trekker.
export function touchContext(w, { started = true, menuOpen = false, shiftMode = 'auto', cine = false, hengel = false } = {}) {
  if (!started || menuOpen) return 'menu';
  if (cine) return 'cutscene';
  if (!w) return 'foot';
  if (w.pigeonMode) return 'pigeon';
  if (w.trainDriving) return 'train';
  if (w.challenge && w.challenge.id === 'fjord') return 'foodtruck';
  // de vliegschool (#397, #151): het lesmenu bij de balie is een eigen situatie (A kiest, B gaat terug,
  // de pijlen bladeren); zit de speler in het lesvliegtuig of de lesheli, dan geldt de gewone
  // vliegindeling. Precies dezelfde keuze als gamepad.js, zodat pad en aanraakbediening gelijk lopen.
  if (w.activityGame === 'vliegschool') {
    const sv = hoofdspeler(w) && hoofdspeler(w).inVehicle;
    if (sv && sv.isPlane) return 'plane';
    if (sv && sv.isHeli) return 'heli';
    return 'vliegschool';
  }
  if (GAME_PAD_CTX[w.activityGame]) return GAME_PAD_CTX[w.activityGame];
  if (playerBusy(w, ['padel', 'activityGame']).busy) return 'minigame';
  // de wandeling neemt de speler niet over, maar de stopknop hoort er wel te zijn (net als op het pad)
  if (w.wandelingActief) return 'minigame';
  // het wachtscherm als een speler wegvalt (coophold.js) staat stil en heeft gewone dialoogknoppen: die tikt de
  // speler gewoon aan (het scherm ligt boven de aanraaklaag), dus de balk gaat opzij in plaats van knoppen te
  // tonen die de gepauzeerde wereld toch niet leest (#151)
  if (w.coopHold) return 'menu';
  // een vraag van Samen spelen: A is ja, B is nee (#151), precies zoals op het pad
  if (coopVraag(w)) return 'coopvraag';
  const v = (hoofdspeler(w) && hoofdspeler(w).inVehicle) || gastStuurVoertuig(w);
  // #502: dezelfde keuze als gamepad.js, in dezelfde volgorde. Het vliegtuig staat vóór de skûtsje-tak omdat
  // planeflight.js world.noLookBack zet (Q is in de kist het roer): zonder deze tak werd een vliegtuig als zeilboot
  // behandeld en miste de speler de daling (Ctrl/B). De bus staat er ook, want alleen PAD_MAPS.bus heeft de deuren
  // (O) en het knielen (K) op de bumpers; met de voertuigindeling waren die op aanraak onbereikbaar.
  if (v) return v.isPlane ? 'plane' : v.isHeli ? 'heli' : w.noLookBack || (v.model && v.model.zeil) ? 'skutsje' : v.farm ? 'trekker' : v.gb && shiftMode !== 'auto' ? 'vehicleManual' : v.isBus ? 'bus' : v.model && v.model.motorbike ? 'motorbike' : v.isBike ? 'bike' : 'vehicle';
  // een bijbaan of tekstpaneel dat de invoer opeist (stagechoice, rechtbank, boa, snackbar: minigameUntil) leest de
  // cijfers 1-4, Tab en Backspace: de minigame-indeling zet die op de D-pad, dus achter "Meer" (#151)
  if (w.minigameUntil > w.time) return 'minigame';
  if (hengel) return 'hengelen';
  if (hoofdspeler(w) && hoofdspeler(w).zit && !hoofdspeler(w).zit.remote) return 'zit';   // een bankje of stoel (#1400): dezelfde indeling als op het pad
  return 'foot';
}

// #1435: de Rem-knop (S) is ook de achteruitversnelling, maar "Rem" zegt dat niet. Staat het voertuig (bijna) stil of rijdt het al
// achteruit, dan heet dezelfde knop "Achteruit" (een pijl omlaag); rolt het vooruit, dan blijft het "Rem". Een kleine hysterese
// voorkomt flikkeren rond stilstand. Geen extra knop: dezelfde plek, dezelfde toets.
export const REVERSE_BELOW = 0.8, BRAKE_ABOVE = 2;
export function brakeLabel(speed, prev = 'Rem') {
  if (!Number.isFinite(speed)) return 'Rem';
  if (speed < REVERSE_BELOW) return 'Achteruit';
  if (speed > BRAKE_ABOVE) return 'Rem';
  return prev === 'Achteruit' ? 'Achteruit' : 'Rem';
}
// de snelheid vooruit (m/s, achteruit negatief) van het voertuig van de hoofdspeler; null buiten een voertuig
export function vehicleForwardSpeed(w) {
  const v = w && hoofdspeler(w) && hoofdspeler(w).inVehicle;
  return v && Number.isFinite(v.speed) ? v.speed : null;
}

// Setting touchControls: 'auto' follows the device, 'aan' and 'uit' force it.
export const TOUCH_CHOICES = ['auto', 'aan', 'uit'];
export function touchMode(setting, detected) {
  return setting === 'aan' ? true : setting === 'uit' ? false : !!detected;
}

// Op een touchscreen opent Besturing op het tabblad Aanraken; met toetsenbord
// of controller op het toetsenoverzicht (#805).
export function defaultControlsSubtab(touch) {
  return touch ? 'aanraken' : 'tegels';
}

// Screen class and orientation: buttons scale with the short side so a thumb
// reaches them on a phone and they don't float far apart on a tablet. The
// game is played landscape; portrait gets a hint to turn the device.
export function touchLayout({ width = 800, height = 400 } = {}) {
  const short = Math.min(width, height), long = Math.max(width, height);
  const cls = short >= 600 && long >= 900 ? 'tablet' : 'phone';
  const base = cls === 'tablet' ? 1.15 : short < 360 ? 0.8 : 0.9;
  const portrait = height > width;
  return {
    cls, portrait, orientation: portrait ? 'portrait' : 'landscape',
    // the left block (176 px) and the right diamond (about 250 px) must fit side by side, also on a narrow portrait screen
    scale: Math.round(Math.max(0.7, Math.min(1.3, base * (short / (cls === 'tablet' ? 768 : 400) > 1.3 ? 1.1 : 1), width / 480)) * 100) / 100,
    hint: portrait ? 'Draai je toestel voor de beste besturing' : '',
    // the stick zone gets less of the screen on a narrow phone so the look zone stays big enough
    leftShare: cls === 'tablet' ? 0.4 : 0.45,
  };
}

// The extra actions (D-pad and view slots: radio, map, weapons, ...) that
// have no button of their own; they sit behind one "Meer" button.
const MORE_SLOTS = ['up', 'down', 'left', 'right', 'view'];
export function touchMore(ctx) {
  if (ctx === 'cutscene') return [];
  const map = PAD_MAPS[padCtx(ctx)] || PAD_MAPS.foot;
  const direct = new Set(touchPlan(ctx).map((b) => b.action));
  const out = [];
  const seen = new Set();
  for (const slot of MORE_SLOTS) {
    const action = map[slot];
    if (action == null || action === 'escape' || action === 'steer' || direct.has(action)) continue;
    const label = labelFor(ctx, action);
    const id = action.startsWith('@wheel') ? '@wheel' : action;
    if (!label || seen.has(id)) continue;
    seen.add(id);
    out.push({ slot, action, label });
  }
  // De radio (F4o, kwaliteitsronde 0.70): de controller heeft hem in een voertuig alleen in het acties-wiel (Overzicht vasthouden), en
  // dat wiel bestaat op een aanraakscherm niet. Daarom staat hij in elke situatie met een radio achter Meer: Radio is een tik op N
  // (de volgende zender; staat hij uit, dan gaat hij aan) en Zenders opent het zenderwiel, met een vak per zender en Uit (tik kiest,
  // een tik naast het wiel sluit). Zo zijn wisselen, vorige, aan of uit en het wiel ook met de vinger te doen.
  if (RADIO_CTX.has(padCtx(ctx))) {
    if (!seen.has('n')) out.push({ slot: 'radio', action: 'n', label: labelFor(ctx, 'n') || 'Radio' });
    out.push({ slot: 'radio', action: '@radiowiel', label: 'Zenders' });
  }
  // Andere kleren (#1154): op de controller staat het in het acties-wiel (WHEEL_ITEMS 'kleren', toets 6); een aanraakscherm heeft geen wiel
  // en geen vrije knop op de voetindeling, dus staat het achter Meer: een tik is de volgende outfit, te voet en in een voertuig.
  if (KLEREN_CTX.has(padCtx(ctx)) && !seen.has('6')) out.push({ slot: 'kleren', action: '6', label: 'Kleren' });
  // Eigen doel (#1043): toets 5 zet een routepunt naar je doel op de kaart (nog eens: weg). Op de controller staat hij in het acties-wiel (WHEEL_ITEMS 'waypoint');
  // een aanraakscherm heeft geen wiel en geen vrije knop, dus staat hij achter Meer: een tik zet of wist het routepunt, te voet, in een voertuig en in de lucht.
  if (DOEL_CTX.has(padCtx(ctx)) && !seen.has('5')) out.push({ slot: 'doel', action: '5', label: 'Routepunt' });
  // Carried consumables radial menu (quickconsume.js): exposed behind Meer on touch devices.
  if (ETEN_CTX.has(padCtx(ctx))) out.push({ slot: 'eten', action: '@etenwiel', label: 'Eten' });
  return out;
}
const KLEREN_CTX = new Set((WHEEL_ITEMS.find((it) => it.id === 'kleren') || { ctx: [] }).ctx);
const DOEL_CTX = new Set((WHEEL_ITEMS.find((it) => it.id === 'waypoint') || { ctx: [] }).ctx);
const ETEN_CTX = new Set((WHEEL_ITEMS.find((it) => it.id === 'eten') || { ctx: [] }).ctx);
// de situaties waarin de radio bestaat: dezelfde als het zenderwiel van het acties-wiel (controls.js WHEEL_ITEMS)
const RADIO_CTX = new Set((WHEEL_ITEMS.find((it) => it.id === 'zenderwiel') || { ctx: [] }).ctx);

// What a key hint (the token a keycap shows, 'E', 'Spatie') says on touch:
// the label of the on-screen button for it, or '' when there is none.
export function touchLabelForToken(token, ctx) {
  const key = tokenKey(token);
  for (const b of [...touchPlan(ctx), ...touchMore(ctx)]) if (b.action === key) return b.label;
  return '';
}

// Two fingers on the map: the zoom factor since the last step and the
// midpoint the zoom turns around. A zero distance changes nothing.
export function pinchStep(prev, cur) {
  const d0 = Math.hypot(prev[0].x - prev[1].x, prev[0].y - prev[1].y);
  const d1 = Math.hypot(cur[0].x - cur[1].x, cur[0].y - cur[1].y);
  return {
    factor: d0 > 1 && d1 > 1 ? d1 / d0 : 1,
    mid: { x: (cur[0].x + cur[1].x) / 2, y: (cur[0].y + cur[1].y) / 2 },
  };
}

// The left thumb's extra buttons sit in the bottom left corner, where the HUD's minimap is: they
// start to the right of it. minimapRight: its right edge in screen px (0 when it is not shown),
// scale: the buttons' zoom (touchLayout), base: where the cluster starts without a minimap.
export function leftButtonX({ minimapRight = 0, scale = 1, base = 24, gap = 10 } = {}) {
  return minimapRight > 0 ? Math.max(base, Math.ceil((minimapRight + gap) / (scale || 1))) : base;
}


// Het schermtoetsenbord (visualViewport) dekt de onderkant van de pagina: hoeveel pixels dat zijn, zodat een tekstveld
// erboven kan blijven. 0 zonder toetsenbord, bij een onbekende viewport of bij een kleine afwijking (adresbalk).
export function keyboardInset({ innerHeight = 0, vvHeight = 0, vvOffsetTop = 0 } = {}) {
  if (!(innerHeight > 0) || !(vvHeight > 0)) return 0;
  const d = innerHeight - vvHeight - Math.max(0, vvOffsetTop);
  return d > 120 ? Math.round(d) : 0;
}

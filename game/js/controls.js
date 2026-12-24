// The control scheme as data: which keyboard keys the player may rebind,
// the controller buttons per situation, and the labels for both. The game
// itself only ever sees the default ("canonical") keys: input.js turns a
// rebound key back into the key it stands in for, and gamepad.js turns
// buttons into those same keys. Node-safe: no DOM at import time.

// Keyboard keys the player may rebind: [canonical key, what it does, group].
// Escape, Enter, the arrows and the mouse stay fixed.
export const KEY_ACTIONS = [
  ['w', 'Vooruit, gas geven; heli: vooruit; vliegtuig: gas; trein: gas', 'beweging'],
  ['s', 'Achteruit, remmen; heli: remmen, achteruit; vliegtuig: gas terug; trein: rem', 'beweging'],
  ['a', 'Links, sturen; heli: draaien; vliegtuig: links rollen', 'beweging'],
  ['d', 'Rechts, sturen; heli: draaien; vliegtuig: rechts rollen', 'beweging'],
  [' ', 'Springen, over hek of auto klimmen, uit het water klimmen, handrem, klapwieken; heli: omhoog; vliegtuig: neus omhoog (ook het pijltje omhoog); trein: noodrem', 'beweging'],
  ['shift', 'Rennen, versnelling, duiken; heli: sneller; vliegtuig: remmen op de baan', 'beweging'],
  ['control', 'Bukken; duif: pikken en landen; heli: omlaag; vliegtuig: neus omlaag (ook het pijltje omlaag)', 'beweging'],
  ['.', 'Rijden, handmatig schakelen: een versnelling hoger', 'beweging'],
  [',', 'Rijden, handmatig schakelen: een versnelling lager', 'beweging'],
  ['j', 'Rijden, handmatig met koppeling: koppeling indrukken', 'beweging'],
  ['e', 'Instappen (ook vanuit het water in een boot), praten, gebruiken, gaan zitten op een bankje of stoel en weer opstaan; duif: pikken; vliegtuig: roer rechts', 'actie'],
  ['f', 'Instappen (tweede toets); duif: poepen', 'actie'],
  ['k', 'Kusje', 'actie'],
  ['0', 'Iemand groeten of aanspreken (de dichtstbijzijnde voorbijganger); bij een bellende getuige: sorry zeggen en het goedmaken met geld', 'actie'],
  ['6', 'Andere kleren, de volgende outfit uit je kast (Outfit 1 tot 5); te voet en in een voertuig, niet in een menu of minigame', 'actie'],
  ['i', 'Hengelen: aan de waterkant of in een boot die stilligt', 'actie'],
  ['y', 'Samen spelen: het stuur aan je bijrijder geven of terugnemen; als bijrijder om het stuur vragen of het teruggeven', 'actie'],
  ['7', 'Samen spelen: roepen "Kom hier" (een baken voor iedereen)', 'actie'],
  ['8', 'Samen spelen: roepen "Help!"', 'actie'],
  ['9', 'Samen spelen: wijzen "Kijk daar" (een stuk voor je uit)', 'actie'],
  ['t', 'Samen spelen: het wiel met snelle zinnen, emotes en doel delen (controller: X); trekker: hef omhoog of omlaag', 'actie'],
  ['q', 'Achterom kijken; skûtsje: zeil aanhalen; vliegtuig: roer links', 'actie'],
  ['z', 'Skûtsje: zeil vieren', 'actie'],
  ['-', 'Snelheid vasthouden aan of uit (gas of rem laat los); op de trekker en in de truck een rustig stuk rijden', 'actie'],
  ['h', 'Toeteren; te voet in een sessie bij een inbraak van een medespeler: de bewoner afleiden (met Shift: de inbreker waarschuwen)', 'actie'],
  ['l', 'Zwaailicht en sirene', 'actie'],
  ['[', 'Richtingaanwijzer links (nog eens: uit)', 'actie'],
  [']', 'Richtingaanwijzer rechts (nog eens: uit)', 'actie'],
  ['p', 'Alarmlichten aan of uit', 'actie'],
  ['v', 'Filmcamera', 'actie'],
  ['r', 'Lak of garagemenu', 'actie'],
  ['c', 'Eerste persoon aan of uit (in de browser {G}); duif: koeren', 'actie'],
  ['x', 'Duif: weer mens worden; trekker: werktuig ontkoppelen (stilstaand); trekker of quad buiten het boerenwerk: een aanhanger koppelen of ontkoppelen (stilstaand); te voet: polsstok (vasthouden laadt, loslaten springt; de toets kies je in Instellingen)', 'actie'],
  // 11-12 (besluit eigenaar: toetsen overal aanpasbaar, ook in voertuigen): G was een vaste toets in de bus, de trein, de rondvaartboot en de
  // trekker, en in de browser stond G op de C-actie (eerste persoon), zodat die diensten daar met het toetsenbord niet te starten waren.
  ['g', 'Bus: de dienst overnemen; rondvaartboot: kadedienst starten; trein: de dienst beginnen; trekker: aftakas aan of uit', 'actie'],
  ['tab', 'Volgend doelwit tijdens het richten; in een sessie: de spelerslijst (controller: rechterstick indrukken)', 'wapens'],
  ['1', 'Slaan', 'wapens'],
  ['2', 'Pistool', 'wapens'],
  ['3', 'Geweer', 'wapens'],
  ['4', 'Gooien: carbidbus, vuurwerk', 'wapens'],
  ['5', 'Routepunt naar je eigen doel (nog eens: weg)', 'menu'],
  ['m', 'Kaart', 'menu'],
  ['o', 'Verhaalstap overslaan', 'menu'],
  ['n', 'Volgende zender (ook te voet; staat de radio uit, dan gaat hij aan); vasthouden: het zenderwiel; met Shift ingedrukt: radio aan of uit, met Alt: de vorige zender', 'menu'],
  ['u', 'Geluid aan of uit', 'menu'],
  ['backspace', 'Minigame stoppen', 'menu'],
];
// Acties die er later bij kwamen: een bewaarde indeling van daarvoor kan hun standaardtoets al gebruiken (normalizeKeyBinds ruilt dan)
const LATER_ACTIONS = ['g', '0'];
export const KEY_GROUPS = [['beweging', 'Bewegen'], ['actie', 'Acties'], ['wapens', 'Wapens'], ['menu', 'Telefoon & menu']];
const CANON = new Set(KEY_ACTIONS.map(([k]) => k));
// keys that can never be bound: they open menus, confirm or are the fixed alternatives
const FIXED = new Set(['escape', 'enter', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'meta', 'alt', 'altgraph', 'capslock', 'contextmenu', 'dead', 'unidentified', 'process', 'f11', 'f12']);

// Four user-facing remapping contexts: keys and controller buttons are scoped per context
// so flight, vehicle, on-foot and menu bindings never collide across mutually exclusive modes.
export const BIND_CONTEXTS = ['foot', 'vehicle', 'aircraft', 'menu'];
export const BIND_CONTEXT_TABS = [
  ['foot', 'Te voet'],
  ['vehicle', 'Voertuigen'],
  ['aircraft', 'Lucht'],
  ['menu', 'Menu'],
];
const BIND_CONTEXT_SET = new Set(BIND_CONTEXTS);

// Maps every live gameplay situation (gamepad.js context() / PAD_MAPS) to one remapping context.
const SITUATION_TO_CONTEXT = {
  aircraft: 'aircraft',
  plane: 'aircraft',
  heli: 'aircraft',
  pigeon: 'aircraft',
  vehicle: 'vehicle',
  vehicleManual: 'vehicle',
  bus: 'vehicle',
  skutsje: 'vehicle',
  trekker: 'vehicle',
  train: 'vehicle',
  menu: 'menu',
  osk: 'menu',
  film: 'menu',
  vliegschool: 'menu',
  foot: 'foot',
  minigame: 'foot',
  zit: 'foot',
  coopvraag: 'foot',
  zinnenwiel: 'foot',
  hengelen: 'foot',
  klokken: 'foot',
  pannenkoek: 'foot',
  klimtoren: 'foot',
  voetbal: 'foot',
  foodtruck: 'foot',
};

export function bindContextFor(situation) {
  if (typeof situation !== 'string' || !situation) return 'foot';
  return SITUATION_TO_CONTEXT[situation] || 'foot';
}

let activeBindContext = 'foot';
let contextProvider = null;
export function setActiveBindContext(ctx) { activeBindContext = bindContextFor(ctx); }
export function setContextProvider(fn) { contextProvider = typeof fn === 'function' ? fn : null; }
export function getActiveBindContext() { return contextProvider ? bindContextFor(contextProvider()) : activeBindContext; }

// Keyboard action metadata split by remapping context so multi-mode keys (e, q, control, space)
// appear as distinct actions in each relevant context instead of bundled rows.
export const KEY_ACTIONS_BY_CONTEXT = {
  foot: [
    ['w', 'Vooruit lopen', 'beweging'],
    ['s', 'Achteruit lopen', 'beweging'],
    ['a', 'Links lopen', 'beweging'],
    ['d', 'Rechts lopen', 'beweging'],
    [' ', 'Springen, over hek of auto klimmen, uit het water klimmen', 'beweging'],
    ['shift', 'Rennen, duiken', 'beweging'],
    ['control', 'Bukken', 'beweging'],
    ['e', 'Instappen (ook vanuit het water in een boot), praten, gebruiken, gaan zitten en weer opstaan', 'actie'],
    ['f', 'Instappen, gebruiken (tweede toets)', 'actie'],
    ['k', 'Kusje', 'actie'],
    ['0', 'Iemand groeten of aanspreken; bij een bellende getuige: sorry zeggen en het goedmaken met geld', 'actie'],
    ['6', 'Andere kleren, de volgende outfit uit je kast (Outfit 1 tot 5)', 'actie'],
    ['i', 'Hengelen aan de waterkant', 'actie'],
    ['7', 'Samen spelen: roepen "Kom hier" (een baken voor iedereen)', 'actie'],
    ['8', 'Samen spelen: roepen "Help!"', 'actie'],
    ['9', 'Samen spelen: wijzen "Kijk daar" (een stuk voor je uit)', 'actie'],
    ['t', 'Samen spelen: wiel met snelle zinnen, emotes en doel delen; zittend: tijd sneller', 'actie'],
    ['q', 'Voetbal: van speler wisselen', 'actie'],
    ['h', 'Samen spelen bij inbraak: bewoner afleiden (met Shift: inbreker waarschuwen)', 'actie'],
    ['v', 'Filmcamera', 'actie'],
    ['r', 'Lak of garagemenu', 'actie'],
    ['c', 'Eerste persoon aan of uit (in de browser {G})', 'actie'],
    ['x', 'Polsstok (vasthouden laadt, loslaten springt)', 'actie'],
    ['tab', 'Volgend doelwit tijdens het richten; in een sessie: spelerslijst', 'wapens'],
    ['1', 'Slaan', 'wapens'],
    ['2', 'Pistool', 'wapens'],
    ['3', 'Geweer', 'wapens'],
    ['4', 'Gooien: carbidbus, vuurwerk', 'wapens'],
    ['5', 'Routepunt naar je eigen doel (nog eens: weg)', 'menu'],
    ['m', 'Kaart', 'menu'],
    ['o', 'Verhaalstap overslaan', 'menu'],
    ['n', 'Volgende zender; vasthouden: zenderwiel; met Shift: radio aan of uit; met Alt: vorige zender', 'menu'],
    ['u', 'Geluid aan of uit', 'menu'],
    ['backspace', 'Minigame stoppen', 'menu'],
  ],
  vehicle: [
    ['w', 'Gas geven; trein: gas', 'beweging'],
    ['s', 'Remmen, achteruit; trein: rem', 'beweging'],
    ['a', 'Links sturen', 'beweging'],
    ['d', 'Rechts sturen', 'beweging'],
    [' ', 'Handrem; trein: noodrem', 'beweging'],
    ['shift', 'Sneller, wheelie op de motor', 'beweging'],
    ['control', 'Fiets: voorwieltruc', 'beweging'],
    ['.', 'Handmatig schakelen: een versnelling hoger', 'beweging'],
    [',', 'Handmatig schakelen: een versnelling lager', 'beweging'],
    ['j', 'Handmatig met koppeling: koppeling indrukken', 'beweging'],
    ['e', 'Uitstappen', 'actie'],
    ['f', 'Uitstappen (tweede toets)', 'actie'],
    ['k', 'Bus: knielen; trein: deuren openen of sluiten', 'actie'],
    ['6', 'Andere kleren, de volgende outfit uit je kast (Outfit 1 tot 5)', 'actie'],
    ['i', 'Hengelen in een stilliggende boot', 'actie'],
    ['y', 'Samen spelen: het stuur aan je bijrijder geven, terugnemen of erom vragen', 'actie'],
    ['7', 'Samen spelen: roepen "Kom hier" (een baken voor iedereen)', 'actie'],
    ['8', 'Samen spelen: roepen "Help!"', 'actie'],
    ['9', 'Samen spelen: wijzen "Kijk daar" (een stuk voor je uit)', 'actie'],
    ['t', 'Trekker: hef omhoog of omlaag; trein: door de trein lopen; Samen spelen: snelle zinnen', 'actie'],
    ['q', 'Achterom kijken; skûtsje: zeil aanhalen', 'actie'],
    ['z', 'Skûtsje: zeil vieren', 'actie'],
    ['-', 'Snelheid vasthouden aan of uit (trekker en truck)', 'actie'],
    ['h', 'Toeteren; trein: fluit', 'actie'],
    ['l', 'Zwaailicht en sirene', 'actie'],
    ['[', 'Richtingaanwijzer links (nog eens: uit)', 'actie'],
    [']', 'Richtingaanwijzer rechts (nog eens: uit)', 'actie'],
    ['p', 'Alarmlichten aan of uit', 'actie'],
    ['v', 'Filmcamera', 'actie'],
    ['r', 'Lak of garagemenu; trekker: tanken', 'actie'],
    ['c', 'Eerste persoon of cabinecamera aan of uit (in de browser {G})', 'actie'],
    ['x', 'Trekker of quad: werktuig of aanhanger koppelen of ontkoppelen (stilstaand)', 'actie'],
    ['g', 'Bus: dienst overnemen; rondvaartboot: kadedienst; trein: dienst beginnen; trekker: aftakas', 'actie'],
    ['tab', 'In een sessie: spelerslijst', 'actie'],
    ['5', 'Routepunt naar je eigen doel (nog eens: weg)', 'menu'],
    ['m', 'Kaart', 'menu'],
    ['o', 'Bus: deuren; verhaalstap overslaan', 'menu'],
    ['n', 'Volgende zender; vasthouden: zenderwiel; met Shift: radio aan of uit; met Alt: vorige zender', 'menu'],
    ['u', 'Geluid aan of uit', 'menu'],
    ['backspace', 'Dienst of minigame stoppen', 'menu'],
  ],
  aircraft: [
    ['w', 'Heli: vooruit; vliegtuig: gas; duif: vooruit', 'beweging'],
    ['s', 'Heli: remmen, achteruit; vliegtuig: gas terug; duif: afremmen', 'beweging'],
    ['a', 'Heli: links draaien; vliegtuig: links rollen; duif: links', 'beweging'],
    ['d', 'Heli: rechts draaien; vliegtuig: rechts rollen; duif: rechts', 'beweging'],
    [' ', 'Heli: omhoog; vliegtuig: neus omhoog (ook pijltje omhoog); duif: klapwieken', 'beweging'],
    ['shift', 'Heli: sneller; vliegtuig: remmen op de baan; duif: sneller', 'beweging'],
    ['control', 'Heli: omlaag; vliegtuig: neus omlaag (ook pijltje omlaag); duif: pikken en landen', 'beweging'],
    ['e', 'Vliegtuig: roer rechts; heli: uitstappen; duif: pikken', 'actie'],
    ['f', 'Vliegtuig: uitstappen (stilstaand); duif: poepen', 'actie'],
    ['k', 'Vliegtuig: kleppen', 'actie'],
    ['q', 'Vliegtuig: roer links; duif: rondkijken', 'actie'],
    ['g', 'Vliegtuig: landingsgestel in of uit', 'actie'],
    ['l', 'Landingslicht aan of uit', 'actie'],
    ['c', 'Eerste persoon aan of uit (in de browser {G}); duif: koeren', 'actie'],
    ['x', 'Duif: weer mens worden', 'actie'],
    ['v', 'Heli: filmcamera', 'actie'],
    ['7', 'Samen spelen: roepen "Kom hier" (een baken voor iedereen)', 'actie'],
    ['8', 'Samen spelen: roepen "Help!"', 'actie'],
    ['9', 'Samen spelen: wijzen "Kijk daar" (een stuk voor je uit)', 'actie'],
    ['t', 'Samen spelen: wiel met snelle zinnen, emotes en doel delen', 'actie'],
    ['tab', 'In een sessie: spelerslijst', 'actie'],
    ['5', 'Routepunt naar je eigen doel (nog eens: weg)', 'menu'],
    ['m', 'Kaart', 'menu'],
    ['o', 'Verhaalstap overslaan', 'menu'],
    ['n', 'Volgende zender; vasthouden: zenderwiel; met Shift: radio aan of uit; met Alt: vorige zender', 'menu'],
    ['u', 'Geluid aan of uit', 'menu'],
    ['backspace', 'Vluchtdienst of les stoppen', 'menu'],
  ],
  menu: [
    [' ', 'Kaart: naar jezelf springen; filmpje overslaan', 'menu'],
    ['q', 'Vorig tabblad of onderdeel', 'menu'],
    ['e', 'Volgend tabblad of onderdeel', 'menu'],
    ['[', 'Vorig tabblad, uitzoomen op de kaart', 'menu'],
    [']', 'Volgend tabblad, inzoomen op de kaart', 'menu'],
    ['tab', 'Volgend veld of onderdeel', 'menu'],
    ['m', 'Kaart openen of sluiten', 'menu'],
    ['u', 'Geluid aan of uit', 'menu'],
    ['backspace', 'Terug', 'menu'],
  ],
};

export function contextKeyActions(ctx = getActiveBindContext()) {
  return KEY_ACTIONS_BY_CONTEXT[bindContextFor(ctx)] || KEY_ACTIONS_BY_CONTEXT.foot;
}

// Detects whether a binds object uses the scoped schema ({ foot?: {...}, ... })
// rather than a flat legacy { canonical: physical } map.
export function isScopedBinds(binds) {
  if (!binds || typeof binds !== 'object' || Array.isArray(binds)) return false;
  let hasContextObj = false;
  for (const k of Object.keys(binds)) {
    const v = binds[k];
    if (BIND_CONTEXT_SET.has(k) && v && typeof v === 'object' && !Array.isArray(v)) hasContextObj = true;
    else return false;
  }
  return hasContextObj;
}

function flatKeyMap(binds, ctx) {
  if (!binds || typeof binds !== 'object') return null;
  if (isScopedBinds(binds)) return binds[bindContextFor(ctx)] || null;
  return binds;
}

export function isBindableKey(k) {
  if (typeof k !== 'string' || !k || FIXED.has(k)) return false;
  if (/^f\d+$/.test(k)) return false;
  return k.length === 1 || CANON.has(k) || /^[a-z]+$/.test(k);
}

// In a browser Ctrl+W closes the tab and Ctrl+W is how you crouch forward or
// fly the heli down and ahead, so there Ctrl's action starts on C (and the
// pigeon's coo moves from C to G, and G's vehicle service to B). The desktop app keeps Ctrl.
const BROWSER_KEYS = { control: 'c', c: 'g', g: 'b' };
const inDesktopApp = () => !!(typeof window !== 'undefined' && window.gdeDesktop && window.gdeDesktop.isDesktop);
let platformKeys = typeof window !== 'undefined' && !inDesktopApp() ? BROWSER_KEYS : {};
// 'browser' or 'desktop'; the tests use it, the game detects it on load
export function setKeyPlatform(kind) { platformKeys = kind === 'browser' ? BROWSER_KEYS : {}; }
export function defaultKey(canon) { return platformKeys[canon] || canon; }

// binds: scoped { foot?: { canon: phys }, ... } or flat legacy { canon: phys }.
export function physicalKey(binds, canon, ctx = getActiveBindContext()) {
  const m = flatKeyMap(binds, ctx);
  const p = m && m[canon];
  return typeof p === 'string' && p ? p : defaultKey(canon);
}

function normalizeFlatKeyMap(binds, actions) {
  const out = {};
  if (!binds || typeof binds !== 'object') return out;
  const actionKeys = new Set(actions.map(([c]) => c));
  for (const [c] of actions) {
    const p = binds[c];
    if (typeof p !== 'string' || !isBindableKey(p) || p === defaultKey(c)) continue;
    out[c] = p;
  }
  // Een actie die er later bij kwam (G, 11-12) en waarvan de standaardtoets al door een eerdere keuze van de speler bezet is: die
  // ruilt naar de vrijgekomen toets van die keuze (zoals bindKey ruilt), zodat een bewaarde indeling nooit verdwijnt.
  for (const c of LATER_ACTIONS) {
    if (!actionKeys.has(c) || out[c] !== undefined) continue;
    const holder = actions.find(([o]) => o !== c && out[o] === defaultKey(c));
    if (!holder) continue;
    const free = defaultKey(holder[0]);
    if (actions.every(([o]) => (out[o] || defaultKey(o)) !== free)) out[c] = free;
  }
  const seen = new Set();
  for (const [c] of actions) {
    const p = out[c] || defaultKey(c);
    if (seen.has(p)) delete out[c];
    seen.add(out[c] || defaultKey(c));
  }
  // a reset entry can collide again; fall back to the defaults then
  const all = actions.map(([c]) => out[c] || defaultKey(c));
  if (new Set(all).size !== all.length) return {};
  return out;
}

// Binds `canon` to the physical key `phys`. When `ctx` is given (or `binds` is scoped),
// conflict checks and swaps stay inside that single context so keys can be reused across
// mutually exclusive contexts. Returns the new binds and the action that moved (or null).
export function bindKey(binds, canon, phys, ctx) {
  if (ctx !== undefined || isScopedBinds(binds)) {
    const c = bindContextFor(ctx !== undefined ? ctx : getActiveBindContext());
    const actions = contextKeyActions(c);
    const valid = actions.some(([k]) => k === canon);
    const scoped = migrateKeyBinds(binds);
    if (!valid || !isBindableKey(phys)) return { binds: scoped, swapped: null };
    const cur = { ...(scoped[c] || {}) };
    const old = cur[canon] || defaultKey(canon);
    let swapped = null;
    for (const [a] of actions) {
      if (a !== canon && (cur[a] || defaultKey(a)) === phys) { cur[a] = old; swapped = a; }
    }
    cur[canon] = phys;
    const clean = normalizeFlatKeyMap(cur, actions);
    const next = { ...scoped };
    if (Object.keys(clean).length) next[c] = clean;
    else delete next[c];
    return { binds: next, swapped };
  }
  const out = { ...(binds || {}) };
  if (!CANON.has(canon) || !isBindableKey(phys)) return { binds: out, swapped: null };
  const old = physicalKey(out, canon);
  let swapped = null;
  for (const [c] of KEY_ACTIONS) {
    if (c !== canon && physicalKey(out, c) === phys) { out[c] = old; swapped = c; }
  }
  out[canon] = phys;
  return { binds: normalizeKeyBinds(out), swapped };
}

// Drops unknown, identity and duplicate entries (a damaged save) so the
// result is always a clean one-key-per-action table (per context when scoped).
export function normalizeKeyBinds(binds, ctx) {
  if (!binds || typeof binds !== 'object' || Array.isArray(binds)) return {};
  if (ctx !== undefined) {
    const m = isScopedBinds(binds) ? binds[bindContextFor(ctx)] : binds;
    return normalizeFlatKeyMap(m, contextKeyActions(ctx));
  }
  if (isScopedBinds(binds)) {
    const out = {};
    for (const c of BIND_CONTEXTS) {
      if (!binds[c] || typeof binds[c] !== 'object') continue;
      const clean = normalizeFlatKeyMap(binds[c], contextKeyActions(c));
      if (Object.keys(clean).length) out[c] = clean;
    }
    return out;
  }
  return normalizeFlatKeyMap(binds, KEY_ACTIONS);
}

// Migrates a flat legacy keyBinds object into the scoped per-context schema by applying
// legacy entries across every relevant context, or normalizes an already-scoped object.
export function migrateKeyBinds(binds) {
  if (!binds || typeof binds !== 'object' || Array.isArray(binds)) return {};
  if (isScopedBinds(binds)) return normalizeKeyBinds(binds);
  const flat = normalizeFlatKeyMap(binds, KEY_ACTIONS);
  if (!Object.keys(flat).length) return {};
  const out = {};
  for (const c of BIND_CONTEXTS) {
    const actions = contextKeyActions(c);
    const sub = {};
    for (const [k] of actions) if (flat[k] !== undefined) sub[k] = flat[k];
    const clean = normalizeFlatKeyMap(sub, actions);
    if (Object.keys(clean).length) out[c] = clean;
  }
  return out;
}

// physical key -> canonical key; a canonical key that was bound away maps to
// null (it does nothing now). Keys not in the table pass through unchanged.
export function keyTranslation(binds, ctx) {
  const scoped = ctx !== undefined || isScopedBinds(binds);
  const c = bindContextFor(ctx !== undefined ? ctx : getActiveBindContext());
  const actions = scoped ? contextKeyActions(c) : KEY_ACTIONS;
  const map = new Map();
  // Browser-safe defaults (Ctrl+W protection) apply in every context for keys in platformKeys.
  for (const [k] of Object.entries(platformKeys)) {
    if (!actions.some(([a]) => a === k)) map.set(k, null);
  }
  for (const [a] of actions) {
    const p = physicalKey(binds, a, c);
    if (p !== a) map.set(a, null);
  }
  for (const [a] of actions) {
    const p = physicalKey(binds, a, c);
    if (p !== a) map.set(p, a);
  }
  return map;
}

// Builds a translation Map for each of the four remapping contexts.
export function keyTranslations(binds) {
  const out = {};
  for (const c of BIND_CONTEXTS) out[c] = keyTranslation(binds, c);
  return out;
}

const KEY_NAMES = { ' ': 'SPATIE', shift: 'SHIFT', control: 'CTRL', tab: 'TAB', backspace: 'BACKSPACE', escape: 'ESC', enter: 'Enter', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', delete: 'DEL' };
export function keyName(k) {
  return KEY_NAMES[k] || String(k).toUpperCase();
}
// The key an action is on now, for running text: 'Ctrl', 'Spatie', 'C'.
export function keyWord(binds, canon, ctx = getActiveBindContext()) {
  const n = keyName(physicalKey(binds, canon, ctx));
  return n.length > 1 && /^[A-Z]+$/.test(n) ? n[0] + n.slice(1).toLowerCase() : n;
}

// Glyph tokens (prompts.js glyphHtml, the Besturing table) to canonical keys.
const TOKEN_KEYS = { SPACE: ' ', SPATIE: ' ', SHIFT: 'shift', CTRL: 'control', TAB: 'tab', BACKSPACE: 'backspace', ESC: 'escape', ENTER: 'enter' };
export function tokenKey(token) {
  const t = String(token).trim();
  if (TOKEN_KEYS[t.toUpperCase()]) return TOKEN_KEYS[t.toUpperCase()];
  return t.length === 1 ? t.toLowerCase() : t.toLowerCase();
}

// --- controller --------------------------------------------------------------

// Buttons in the W3C "standard" gamepad mapping order.
export const PAD_BUTTONS = ['a', 'b', 'x', 'y', 'lb', 'rb', 'lt', 'rt', 'view', 'start', 'ls', 'rs', 'up', 'down', 'left', 'right'];
// buttons the player may move around (Start always opens the pause menu)
export const PAD_REMAPPABLE = PAD_BUTTONS.filter((b) => b !== 'start');

// binds: scoped { foot?: { slot: phys }, ... } or flat legacy { slot: phys }.
export function physicalButton(binds, slot, ctx = getActiveBindContext()) {
  const m = flatKeyMap(binds, ctx);
  const p = m && m[slot];
  return PAD_REMAPPABLE.includes(p) ? p : slot;
}

function normalizeFlatPadMap(binds) {
  const out = {};
  if (!binds || typeof binds !== 'object') return out;
  for (const s of PAD_REMAPPABLE) if (PAD_REMAPPABLE.includes(binds[s]) && binds[s] !== s) out[s] = binds[s];
  const all = PAD_REMAPPABLE.map((s) => out[s] || s);
  return new Set(all).size === all.length ? out : {};
}

export function bindButton(binds, slot, phys, ctx) {
  if (ctx !== undefined || isScopedBinds(binds)) {
    const c = bindContextFor(ctx !== undefined ? ctx : getActiveBindContext());
    const scoped = migratePadBinds(binds);
    if (!PAD_REMAPPABLE.includes(slot) || !PAD_REMAPPABLE.includes(phys)) return { binds: scoped, swapped: null };
    const cur = { ...(scoped[c] || {}) };
    const old = cur[slot] || slot;
    let swapped = null;
    for (const s of PAD_REMAPPABLE) if (s !== slot && (cur[s] || s) === phys) { cur[s] = old; swapped = s; }
    cur[slot] = phys;
    const clean = normalizeFlatPadMap(cur);
    const next = { ...scoped };
    if (Object.keys(clean).length) next[c] = clean;
    else delete next[c];
    return { binds: next, swapped };
  }
  const out = { ...(binds || {}) };
  if (!PAD_REMAPPABLE.includes(slot) || !PAD_REMAPPABLE.includes(phys)) return { binds: out, swapped: null };
  const old = physicalButton(out, slot);
  let swapped = null;
  for (const s of PAD_REMAPPABLE) if (s !== slot && physicalButton(out, s) === phys) { out[s] = old; swapped = s; }
  out[slot] = phys;
  return { binds: normalizePadBinds(out), swapped };
}

export function normalizePadBinds(binds, ctx) {
  if (!binds || typeof binds !== 'object' || Array.isArray(binds)) return {};
  if (ctx !== undefined) {
    const m = isScopedBinds(binds) ? binds[bindContextFor(ctx)] : binds;
    return normalizeFlatPadMap(m);
  }
  if (isScopedBinds(binds)) {
    const out = {};
    for (const c of BIND_CONTEXTS) {
      if (!binds[c] || typeof binds[c] !== 'object') continue;
      const clean = normalizeFlatPadMap(binds[c]);
      if (Object.keys(clean).length) out[c] = clean;
    }
    return out;
  }
  return normalizeFlatPadMap(binds);
}

// Migrates a flat legacy padBinds object into the scoped per-context schema by applying
// the legacy permutation across all four contexts, or normalizes an already-scoped object.
export function migratePadBinds(binds) {
  if (!binds || typeof binds !== 'object' || Array.isArray(binds)) return {};
  if (isScopedBinds(binds)) return normalizePadBinds(binds);
  const flat = normalizeFlatPadMap(binds);
  if (!Object.keys(flat).length) return {};
  const out = {};
  for (const c of BIND_CONTEXTS) out[c] = { ...flat };
  return out;
}

// physical button -> the slot it plays (for the active context)
export function buttonSlots(binds, layout, ctx = getActiveBindContext()) {
  const m = {};
  for (const s of PAD_BUTTONS) m[nintendoSwap(physicalButton(binds, s, ctx), layout)] = s;
  return m;
}

// Nintendo-indeling ('switch'): bevestigen zit op de rechterknop en terug op de
// onderste (A/B en X/Y wisselen van plek). Alleen de vier gezichtsknoppen.
const NINTENDO_SWAP = { a: 'b', b: 'a', x: 'y', y: 'x' };
export function nintendoSwap(phys, layout) {
  return layout === 'switch' && NINTENDO_SWAP[phys] ? NINTENDO_SWAP[phys] : phys;
}
// Het label van een spelknop in de hints: bij Nintendo staat 'a' op de rechterknop.
export function glyphFaceSlot(slot, family) { return nintendoSwap(slot, family); }

// What each button does per situation. A string is a key (held while the
// button is); '@...' are the mouse stand-ins: @fire (left button), @aim
// (right button), @wheel+/@wheel- (scroll, the next/previous weapon).
// stick: what the left stick does - 'move' (analog walk, plus WASD for the
// minigames and the helicopter: forward/back and turn), 'arrows' (the arrow
// keys); triggers 'drive' make RT/LT the gas and the brake.
// X hengelt in een stilliggende boot (D-pad omlaag in PAD_MAPS.vehicle/skutsje, #495); te voet blijft X
// de tweede gebruikstoets (F), want dat is ook "uitstappen" bij de attracties (reuzenrad) en de
// aanraakbediening heeft er een F-knop voor (scripts/reuzenrad_invoer_test.mjs). Sta je aan de waterkant,
// dan geldt de hengelsituatie hieronder en hengelt X (#151).
const FOOT = {
  a: ' ', b: 'control', x: 'f', y: 'e', lb: '@wheel-', rb: '@wheel+', lt: '@aim', rt: '@fire',
  ls: 'shift', rs: 'tab', up: 'n', down: 'k', left: 'o', right: 'r', view: 'm', start: 'escape', stick: 'move',
};
// Minigames with their own button layout: world.activityGame -> PAD_MAPS situation
export const GAME_PAD_CTX = { carillon: 'klokken', pannenkoek: 'pannenkoek', klimtoren: 'klimtoren', voetbal: 'voetbal' };

export const PAD_MAPS = {
  foot: FOOT,
  // #495: LB is de hef van de trekker en D-pad omlaag hengelt in een boot die stilligt; de radio (N)
  // en de filmcamera (V) staan daar niet meer op het pad, wel op het toetsenbord.
  vehicle: { a: ' ', b: 'l', x: 'h', y: 'e', lb: 't', rb: '@fire', lt: '@brake', rt: '@gas', ls: 'shift', rs: 'q', up: 'p', down: 'i', left: '[', right: ']', view: 'm', start: 'escape', stick: 'steer' },
  // de bus (#444): LB de deuren (O), RB de kneel (K); de radio en het schieten staan daar niet (de D-pad omhoog blijft het stuur geven, zie PAD_COOP)
  bus: { a: ' ', b: 'l', x: 'h', y: 'e', lb: 'o', rb: 'k', lt: '@brake', rt: '@gas', ls: 'shift', rs: 'q', up: 'p', down: 'v', left: '[', right: ']', view: 'm', start: 'escape', stick: 'steer' },
  // manual shifting (setting shiftMode): the bumpers shift, L3 is the clutch, the hef moves to the D-pad
  vehicleManual: { a: ' ', b: 'l', x: 'h', y: 'e', lb: ',', rb: '.', lt: '@brake', rt: '@gas', ls: 'j', rs: 'q', up: 't', down: 'i', left: '[', right: ']', view: 'm', start: 'escape', stick: 'steer' },
  skutsje: { a: ' ', b: 'l', x: 'h', y: 'e', lb: 'z', rb: 'q', lt: '@brake', rt: '@gas', ls: 'shift', rs: null, up: null, down: 'i', left: 'o', right: 'r', view: 'm', start: 'escape', stick: 'steer' },
  // the helicopter: left stick flies (forward/back, turn), A or RT up, B or LT down, RB or L3 faster.
  // #151: B blijft Ctrl (dalen); de heli zakt zonder die knop niet. Daarom is B hier geen stopknop: de
  // stop staat op de D-pad rechts (Backspace) en dus achter Meer op aanraak. Die keuze van de eigenaar
  // (test met een echte controller, 22-10) blijft staan; verplaats B niet zonder de daalknop elders te zetten.
  heli: { a: ' ', b: 'control', x: 'l', y: 'e', lb: null, rb: 'shift', lt: 'control', rt: ' ', ls: 'shift', rs: null, up: null, down: 'v', left: 'o', right: 'backspace', view: 'm', start: 'escape', stick: 'move' },
  // het vliegtuig (#502): als de heli, met de kleppen op LB en het gestel op X. De D-pad links/rechts is het roer
  // (Q en E, precies de toetsen die planecontrol.js leest); daar stonden Overslaan (O) en Stop (Backspace), die in de
  // lucht geen roer zijn. Die twee zijn naar de rechtopstaande D-pad verhuisd: omhoog slaat een verhaalstap over,
  // omlaag stopt de vluchtdienst (de dienst zelf noemt Backspace als stoptoets, activities.js). De filmcamera (V) stond
  // op de D-pad omlaag terwijl de balk hem in de kist juist verbergt (labelFor 'plane', 'v'); die plek is nu van het
  // stoppen. Het roer links en rechts zit op de D-pad (Q en E). Y is uitstappen (besluit 10, #1664): F is de tweede gebruikstoets die
  // player.js ook leest, zodat het uitstappen niet meer op E (het roer rechts) hoeft te zitten en je bij elke roertik
  // niet per ongeluk de kist verlaat of een melding krijgt; uitstappen blijft pas mogelijk als je stilstaat (planeExitBlock).
  plane: { a: ' ', b: 'control', x: 'g', y: 'f', lb: 'k', rb: 'shift', lt: 'control', rt: ' ', ls: 'shift', rs: 'l', up: 'o', down: 'backspace', left: 'q', right: 'e', view: 'm', start: 'escape', stick: 'move' },
  pigeon: { a: ' ', b: 'control', x: 'f', y: 'e', lb: 'c', rb: 'q', lt: 'shift', rt: '@fire', ls: 'shift', rs: null, up: null, down: 'x', left: 'o', right: null, view: 'm', start: 'escape', stick: 'move' },
  train: { a: ' ', b: 'backspace', x: 'h', y: 'e', lb: 'k', rb: 'g', lt: 's', rt: 'w', ls: 'c', rs: null, up: null, down: 't', left: 'o', right: null, view: 'm', start: 'escape', stick: 'move' },
  // carbid, botsauto's, padel and the other games on foot: B stops the game
  // de bijbaan- en tekstpanelen (stagechoice, rechtbank, boa, snackbar: #151) lezen de cijfers 1-4, Tab en
  // Backspace: de D-pad kiest het antwoord, B stopt, de rest blijft de voetindeling
  minigame: { ...FOOT, b: 'backspace', x: 'f', lt: '@aim', rt: '@fire', up: '1', right: '2', down: '3', left: '4', stick: 'move' },
  // wie zit (#1400): LB houdt T vast (de tijd gaat sneller, alleen als je alleen zit), Y is Opstaan (E) en A (Spatie) staat ook op. Het wapenwiel is dan niet nodig.
  zit: { ...FOOT, lb: 't', rb: null },
  // Samen spelen (#151): een vraag of uitslag op het scherm leest J en N (wedstrijd, opdracht, overname,
  // stemming). A is ja, B is nee; de rest blijft de voetindeling zodat je ondertussen kunt doorlopen. De
  // D-pad doet hier niets: N op de D-pad omhoog zou de radio aanzetten.
  coopvraag: { ...FOOT, a: 'j', b: 'n', up: null, down: null, left: null, right: null },
  // het wiel met snelle zinnen staat open (#1606, 22): multiplayerphrasesradial.js leest zelf de stick, A, B en de bumpers; de spelindeling
  // zou ondertussen springen, schieten of lopen. Alles staat dus stil; Start (Escape) sluit het wiel.
  zinnenwiel: { a: null, b: null, x: null, y: null, lb: null, rb: null, lt: null, rt: null, ls: null, rs: null, up: null, down: null, left: null, right: null, view: null, start: 'escape', stick: 'none' },
  // vrij hengelen aan de waterkant (#151): de hint onderin zegt I, dus X hengelt zolang je daar staat;
  // Y blijft instappen en gebruiken (E)
  hengelen: { ...FOOT, x: 'i' },
  // de trekker op het erf (#151): G de aftakas (D-pad omhoog), T de hef (LB), X ontkoppelen (B) en R tanken
  // (D-pad omlaag). Een landbouwmachine heeft geen sirene, dus die plek is vrij; verder rijdt hij als een auto.
  trekker: { a: ' ', b: 'x', x: 'h', y: 'e', lb: 't', rb: '@fire', lt: '@brake', rt: '@gas', ls: 'shift', rs: 'q', up: 'g', down: 'r', left: '[', right: ']', view: 'm', start: 'escape', stick: 'steer' },
  // the carillon: eight bells on the D-pad and the face buttons (A S D F J K L ;), the bumpers pick a tune
  klokken: { a: ';', b: 'l', x: 'j', y: 'k', lb: 'q', rb: 'e', lt: 'backspace', rt: ' ', ls: null, rs: null, up: 'f', down: 's', left: 'a', right: 'd', view: 'm', start: 'escape', stick: 'arrows' },
  // the pancake ship: A B X Y serve the four toppings (Q W E R), the bumpers and LT pick the pans (1 2 3), RT stops
  pannenkoek: { a: 'q', b: 'w', x: 'e', y: 'r', lb: '1', rb: '2', lt: '3', rt: 'backspace', ls: null, rs: null, up: null, down: null, left: null, right: null, view: 'm', start: 'escape', stick: 'none' },
  // de klimtoren (#978): elke hand heeft zijn eigen knop -- LB de linkerhand, RB de rechter (en de D-pad
  // links/rechts kan ook) -- want een stick kan maar één hand tegelijk vasthouden en dan wisselden de
  // hints tussen toetsenbord en controller. A is magnesium (Spatie), B stopt, de stick doet niets.
  klimtoren: { ...FOOT, lb: 'a', rb: 'd', left: 'a', right: 'd', up: null, down: null, b: 'backspace', stick: 'none' },
  // voetbal in de Euroborg (#981): de stick loopt, A een korte pass (F), B een lange pass (E, houd voor kracht), X schiet (Spatie, houd voor kracht), Y wisselt van speler (Q),
  // LB zet druk met een tackle (Ctrl), LT sprint (Shift), de D-pad omhoog wisselt de speelstijl (1), links de vorming (2), omlaag de camera-regie (3), rechts stopt (Backspace). De toetsen zijn dezelfde als op het toetsenbord (voetbalrules.js TOETSEN).
  voetbal: { a: 'f', b: 'e', x: ' ', y: 'q', lb: 'control', rb: null, lt: 'shift', rt: null, ls: null, rs: null, up: '1', down: '3', left: '2', right: 'backspace', view: 'm', start: 'escape', stick: 'move' },
  // the snackwagen: the D-pad and the bumpers pick from the menu
  foodtruck: { a: ' ', b: 'backspace', x: 'backspace', y: 'e', up: '1', right: '2', down: '3', left: '4', lb: '5', rb: '6', lt: null, rt: '@gas', ls: null, rs: null, view: 'm', start: 'escape', stick: 'move' },
  // de vliegschool (#397): het lesmenu bij de balie; A kiest, B gaat terug, de pijlen (en de stick) bladeren. In de lucht
  // kiest gamepad.js de gewone vliegindeling zodra je in het lesvliegtuig zit.
  vliegschool: { a: 'enter', b: 'backspace', x: null, y: null, lb: null, rb: null, lt: null, rt: null, ls: null, rs: null, up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', view: 'm', start: 'escape', stick: 'arrows' },
  // het schermtoetsenbord (onscreenkeyboard.js, #1011): A typt de toets, B wist, X is spatie, Y wisselt hoofdletter, LB en RB zetten de cursor, LT en RT wisselen van laag, Start is Klaar, Overzicht annuleert. De pijlen en de stick lopen over de toetsen.
  osk: { a: 'enter', b: 'backspace', x: ' ', y: 'shift', lb: 'pageup', rb: 'pagedown', lt: '[', rt: ']', ls: null, rs: null, up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', view: 'escape', start: 'f10', stick: 'nav' },
  // een film of cutscene die over te slaan is (29-11): A en Y zijn Spatie, de rest staat stil. Zonder deze indeling had de speler in
  // een Samen-spelen-vraag, de pannenkoekenboot of het lesmenu van de vliegschool geen knop die Spatie gaf: de skip-hint had dan
  // geen glyph en het overslaan werkte niet.
  film: { a: ' ', b: null, x: null, y: ' ', lb: null, rb: null, lt: null, rt: null, ls: null, rs: null, up: null, down: null, left: null, right: null, view: null, start: 'escape', stick: 'none' },
  menu: { a: 'enter', b: 'escape', x: 'delete', y: ' ', lb: 'q', rb: 'e', lt: '[', rt: ']', ls: 'tab', rs: null, up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright', view: 'm', start: 'escape', stick: 'nav' },
};

// golf4-g1 (audit voertuigen B4, B19): on a bike B is the front-wheel trick (Ctrl) and on a motorbike the wheelie (Shift); a bike has no siren, so
// B (L in a car: siren or high beam) was a dead button there, and the trick used to sit on pressing the stick. Not a situation of its own: the
// hints, the radio wheel, the touch layer and the audits key on the situations above; only this one button differs, per vehicle.
export const PAD_VOERTUIG_B = Object.freeze({ fiets: 'control', motor: 'shift' });
export function padVoertuigSoort(v) { return !v ? null : v.model && v.model.motorbike ? 'motor' : v.isBike ? 'fiets' : null; }
// Radio on LB (audit B6): LB was the hef of a tractor, and a loose tractor keeps it; every other vehicle in the automatic layout gets the
// next channel there (N; held, it opens the channel wheel as on the keyboard). Manual shifting keeps its bumpers for the gears.
export function padOverride(ctx, v) {
  const soort = (ctx === 'vehicle' || ctx === 'vehicleManual') ? padVoertuigSoort(v) : null;
  if (soort) return { b: PAD_VOERTUIG_B[soort] };
  if (ctx === 'vehicle' && v && !(v.model && v.model.name === 'tractor')) return { lb: 'n' };
  return null;
}

// Samen spelen: in een voertuig is D-pad omhoog het stuur geven, terugnemen of erom vragen (Y op het toetsenbord, #291);
// de alarmlichten (en bij handmatig schakelen de radio) zijn dan niet op het pad te bereiken zolang er een sessie loopt.
// Te voet: D-pad links, omlaag en rechts zijn de roepjes Kom hier (7), Help! (8) en Kijk daar (9, #367); D-pad omhoog
// brengt je bij de groep (B, #429): de radio staat dan alleen op het toetsenbord. Het kusje, het overslaan van een
// verhaalstap en het lakmenu staan dan ook alleen op het toetsenbord.
export const PAD_COOP = { vehicle: { up: 'y', rs: 'tab' }, bus: { up: 'y', rs: 'tab' }, vehicleManual: { up: 'y', rs: 'tab' }, skutsje: { up: 'y', rs: 'tab' }, foot: { up: 'b', left: '7', down: '8', right: '9', x: 't' }, hengelen: { up: 'b', left: '7', down: '8', right: '9' } }; // #636: rs opent de spelerslijst ook in een voertuig

// Is er een echte samen-sessie? Een sessie van één (Alleen spelen, #554) telt niet mee: de speler is alleen
// en houdt de gewone indeling en uitleg (#560, #568). De hub is er wel, maar er is niemand om iets mee te delen.
export const isSamenSessie = (w) => !!(w && w.coopNet && !w.coopSolo);

// Vraagt Samen spelen om een antwoord (J of N)? Dat doen de wedstrijd (coopwedstrijd3d.js), de opdracht van een gast
// (coopmissie.js), het overnemen van het spel (coophostwisselnet.js), de stemming en de uitnodiging (coopnet.js) en de
// PvP-arena. Elk van die schermen leest de toetsen J en N. Deze vraag staat hier (#151) en niet in gamepad.js, zodat de
// controller en de aanraakbediening hem allebei op precies dezelfde manier stellen: touchlogic.js kiest er de
// coopvraag-indeling mee. Puur: alleen velden van de wereld, geen DOM.
export function coopVraag(w) {
  if (!w) return false;
  if (w.coopGastVraag) return true;                                     // de gastheer: doet hij mee met de opdracht van een gast?
  if (w.coopStem) return true;                                          // een stemming over een tijdsprong
  if (w.coopUitnodiging) return true;                                   // Meedoen met deze opdracht?
  if (w.coopDoelVraag) return true;                                     // een gedeeld doel volgen? (multiplayergoal.js, J of N)
  if (w.coopWisselUi && w.coopWisselUi.vraag) return true;              // het spel overnemen
  const n = w.coopNet;
  if (n && n.role === 'host' && n.wed) {
    if (n.wed.u && n.wed.u.keuze && n.wed.u.keuze[0] === 'wacht') return true;
    if (n.wed.uitslag && !n.wed.hostloos && !n.wed.u && !n.wed.r && !n.wed.lv) return true;
  }
  const g = w.coopWedGast;
  if (g && (g.uitn || (g.uitslag && !g.spiegel) || g.kijk)) return true;
  const arena = w.pvpArenaUitn;
  return !!(arena && arena.keuze && arena.keuze[0] === 'wacht');
}

// P28: een J/N-vraag neemt de voertuigbesturing niet meer over. Wie rijdt of vliegt houdt zijn eigen indeling (gas, rem en
// stuur blijven staan) en antwoordt op twee knoppen die daar vrij zijn: D-pad rechts is ja, links is nee; in de lucht
// (roer op links/rechts) omhoog en omlaag. Een antwoord telt pas VRAAG_INLOOP_MS nadat de vraag in beeld kwam, zodat een
// knop die de speler net voor de kaart indrukte (handrem, spring) niet per ongeluk "ja" is. Puur: geen DOM.
export const VRAAG_INLOOP_MS = 500;
const VRAAG_VOERTUIG = Object.freeze({ right: 'j', left: 'n' });
const VRAAG_LUCHT = Object.freeze({ up: 'j', down: 'n' });
const VRAAG_OVERLAY = Object.freeze({ vehicle: VRAAG_VOERTUIG, vehicleManual: VRAAG_VOERTUIG, bus: VRAAG_VOERTUIG, skutsje: VRAAG_VOERTUIG, trekker: VRAAG_VOERTUIG, heli: VRAAG_LUCHT, plane: VRAAG_LUCHT });
// slot -> toets voor de antwoordknoppen in een voertuigindeling; null als de situatie zijn eigen coopvraag-indeling heeft
export const vraagOverlay = (ctx) => VRAAG_OVERLAY[ctx] || null;
// de knop (slot) voor het token J of N tijdens een vraag in deze situatie; null buiten een voertuigindeling
export function vraagSlotFor(token, ctx) {
  const o = VRAAG_OVERLAY[ctx];
  if (!o) return null;
  const k = tokenKey(token);
  for (const slot of Object.keys(o)) if (o[slot] === k) return slot;
  return null;
}
// telt een antwoord al? since: ms waarop de vraag in beeld kwam (null: geen vraag)
export const vraagInloopKlaar = (since, now) => since == null || now - since >= VRAAG_INLOOP_MS;

// De hintrij van prompts.js die zegt dat je aan de waterkant kunt hengelen (#151): zolang die rij zichtbaar is, doet X
// de hengelactie. De selector staat hier één keer, want gamepad.js en touch.js moeten dezelfde hint volgen; anders
// hengelt de ene bediening wel en de andere niet.
export const HENGEL_HINT = '.ctx-row:not(.gone)[data-id="hengel-vrij"]';

// The button for a canonical key or a mouse token in a situation, as a slot
// name ('a', 'rt', ...) or 'lstick'/'rstick'; null when the pad has none.
export function padSlotFor(token, ctx = 'foot') {
  const map = PAD_MAPS[ctx] || FOOT;
  let t = String(token).trim().toUpperCase();
  const ARROW = { '↑': 'arrowup', '↓': 'arrowdown', '←': 'arrowleft', '→': 'arrowright' };
  if (/^[↑↓←→]{2,}$/.test(t)) t = 'ARROWS';
  else if (ARROW[t]) token = ARROW[t];
  if (t === '⌫') token = 'backspace';
  if (t === 'MOUSE' || t === 'DRAG') return 'rstick';
  if (t === 'WASD' || t === 'ARROWS') return map.stick === 'nav' ? 'dpad' : 'lstick';
  if (t === 'LMB') return find(map, '@fire') || find(map, '@gas');
  if (t === 'RMB') return find(map, '@aim');
  if (t === 'WHEEL') return find(map, '@wheel+');
  const k = tokenKey(token);
  if (ctx !== 'menu' && ctx !== 'osk' && (map.stick === 'steer') && (k === 'a' || k === 'd')) return 'lstick';
  if (map.stick === 'steer' && k === 'w') return find(map, '@gas');
  if (map.stick === 'steer' && k === 's') return find(map, '@brake');
  if (map.stick === 'move' && 'wasd'.includes(k) && k.length === 1) return find(map, k) || 'lstick';
  if (map.stick === 'arrows' && k.startsWith('arrow')) return 'lstick';
  const hit = find(map, k);
  if (hit) return hit;
  // in menus Backspace goes back like Esc
  if (ctx === 'menu' && k === 'backspace') return find(map, 'escape');
  // 'f' does what 'e' does in most places (enter, use)
  if (k === 'f') return find(map, 'e');
  return null;
}

function find(map, v) {
  for (const s of PAD_BUTTONS) if (map[s] === v) return s;
  return null;
}

// Labels per controller family. Xbox and the Steam Deck share letters; the
// PlayStation face buttons are shapes (drawn by glyphs.js).
export const PAD_LAYOUTS = {
  xbox: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'Overzicht', start: 'Menu', ls: 'L3', rs: 'R3', lstick: 'L', rstick: 'R' },
  ps: { a: 'cross', b: 'circle', x: 'square', y: 'triangle', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'Delen', start: 'Opties', ls: 'L3', rs: 'R3', lstick: 'L', rstick: 'R' },
  // Switch: dezelfde plekken, andere letters (de onderste knop is B)
  switch: { a: 'B', b: 'A', x: 'Y', y: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', view: '−', start: '+', ls: 'L3', rs: 'R3', lstick: 'L', rstick: 'R' },
  deck: { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', view: 'Overzicht', start: 'Menu', ls: 'L3', rs: 'R3', lstick: 'L', rstick: 'R' },
};
export const PAD_SLOT_NAMES = {
  a: 'Onderste knop', b: 'Rechter knop', x: 'Linker knop', y: 'Bovenste knop', lb: 'Linker bumper', rb: 'Rechter bumper',
  lt: 'Linker trigger', rt: 'Rechter trigger', view: 'Overzicht/Terug', start: 'Menu/Start', ls: 'Linker stick indrukken', rs: 'Rechter stick indrukken',
  up: 'D-pad omhoog', down: 'D-pad omlaag', left: 'D-pad links', right: 'D-pad rechts',
};

export function padFamily(id) {
  const s = String(id || '').toLowerCase();
  if (/28de|steam deck|valve/.test(s)) return 'deck';
  if (/057e|nintendo|switch|pro controller|joy-?con/.test(s)) return 'switch';
  if (/054c|dualsense|dualshock|playstation/.test(s) || (/wireless controller/.test(s) && !/xbox|045e/.test(s))) return 'ps';
  return 'xbox';
}

// Wat de controllertest en de hints van een pad weten, puur uit de id-tekst en
// `mapping` van de Gamepad API: soort, indeling en of de knoppen standaard
// liggen. Zonder 'standard' mapping (oude Steam Controller, losse Joy-Cons)
// klopt de knoppositie niet: dan zegt `note` wat de speler kan doen.
export function padInfo(id, mapping = '') {
  const s = String(id || '').toLowerCase();
  const family = padFamily(id);
  const standard = mapping === 'standard' || /standard gamepad/.test(s);
  let name = { xbox: 'Controller met letterknoppen', ps: 'Controller met vormknoppen', switch: 'Controller met wisselende letters', deck: 'Draagbare spelcomputer' }[family];
  if (/steam controller/.test(s) || (/28de/.test(s) && /product:\s*(1102|1142)/.test(s))) name = 'Controller met trackpads';
  else if (/joy-?con/.test(s)) name = 'Losse controllerhelft';
  else if (/pro controller/.test(s)) name = 'Controller met wisselende letters';
  let note = '';
  if (!id) note = 'Geen controller gevonden. Druk op een knop.';
  else if (!standard) note = 'Dit pad meldt geen standaardindeling: de knoppen kunnen verkeerd liggen. Zet de controller in de standaardmodus (letterknoppen), of kies bij Controllerindeling de juiste indeling.';
  return { family, name: id ? name : '', standard, note };
}

// What a button does in a specific remapping context ('foot', 'vehicle', 'aircraft', 'menu'),
// for the tabbed controller remap list.
export function slotUseInContext(slot, ctx = 'foot') {
  const c = bindContextFor(ctx);
  if (c === 'menu') {
    const m = PAD_MAPS.menu[slot];
    return m && MENU_WORDS[m] ? MENU_WORDS[m][0].toUpperCase() + MENU_WORDS[m].slice(1) : (m ? describe(m) : '');
  }
  if (c === 'aircraft') {
    const parts = [];
    const add = (mapName, prefix) => {
      const v = PAD_MAPS[mapName] && PAD_MAPS[mapName][slot];
      if (!v) return;
      const d = describe(v);
      if (d && !parts.some((p) => p.toLowerCase().endsWith(d.toLowerCase()))) parts.push(`${prefix}: ${d}`);
    };
    add('heli', 'Heli');
    add('plane', 'Vliegtuig');
    add('pigeon', 'Duif');
    return parts.join(' · ');
  }
  const v = PAD_MAPS[c] && PAD_MAPS[c][slot];
  return v ? describe(v) || '' : '';
}

// UX-audit 23-11 (S10): wat een knop doet per context, voor de kolommen Te voet, Rijden en Menu in Besturing. Rijden is leeg
// als het hetzelfde is als te voet (dan herhaalt de kolom niets).
export function slotUseParts(slot) {
  const d = (ctx) => { const v = PAD_MAPS[ctx][slot]; return v ? describe(v) || '' : ''; };
  const voet = d('foot');
  const rijden = d('vehicle');
  const m = PAD_MAPS.menu[slot];
  return { voet, rijden: rijden && rijden !== voet ? rijden : '', menu: m && MENU_WORDS[m] ? MENU_WORDS[m] : '' };
}

// What a button does on foot and in a vehicle, for the remap list.
export function slotUses(slot) {
  const words = [];
  const say = (ctx, label) => {
    const v = PAD_MAPS[ctx][slot];
    if (!v) return;
    const d = describe(v);
    if (d && !words.some((w) => w.endsWith(d))) words.push((label ? label + ': ' : '') + d);
  };
  say('foot', '');
  say('vehicle', 'rijden');
  const m = PAD_MAPS.menu[slot];
  if (m && MENU_WORDS[m]) words.push('menu: ' + MENU_WORDS[m]);
  return words.join(' · ');
}

const ACTION_WORDS = Object.fromEntries(KEY_ACTIONS.map(([k, d]) => [k, d.split(/[;,]/)[0]]));
Object.assign(ACTION_WORDS, {
  '@fire': 'Aanvallen, schieten', '@aim': 'Richten', '@wheel+': 'Volgend wapen', '@wheel-': 'Vorig wapen', '@gas': 'Gas', '@brake': 'Remmen, achteruit',
  escape: 'Pauzemenu', enter: 'Kiezen', delete: 'Doel wissen',
  // #985 punt 50: Q doet alleen iets in een voertuig (lookBackActive eist inVehicle). Zonder die
  // vermelding zocht een speler te voet naar een functie die er niet was.
  arrowup: 'Omhoog', arrowdown: 'Omlaag', arrowleft: 'Links', arrowright: 'Rechts', ' ': 'Springen, handrem', q: 'Achterom kijken (in een voertuig)', e: 'Instappen, gebruiken', f: 'Gebruiken (tweede knop), duif: poepen', m: 'Kaart',
  b: 'Bij de groep komen (Samen spelen)', t: 'Hef omhoog of omlaag (trekker)',
});
const MENU_WORDS = { enter: 'kiezen', escape: 'terug', delete: 'doel wissen', ' ': 'naar jezelf op de kaart', q: 'vorig onderdeel', e: 'volgend onderdeel', '[': 'vorig tabblad, uitzoomen', ']': 'volgend tabblad, inzoomen', m: 'kaart' };
export function describe(v) {
  return ACTION_WORDS[v] || '';
}

// Look back in a vehicle (hold Q, the right stick or the middle mouse
// button): off during a camera override and while a minigame owns Q.
export function lookBackActive({ inVehicle, override, noLookBack, qDown, middleDown }) {
  return !!inVehicle && !override && ((!!qDown && !noLookBack) || !!middleDown);
}

// How far the chase camera closes on its target this frame. Looking back it
// is rigid: a lagging camera trails the car by speed/rate metres, which at
// speed puts it behind the car again, looking forward.
export const CHASE_FOLLOW_RATE = 6;
export function chaseFollowLerp(dt, { cut = false, lookBack = false } = {}) {
  return cut || lookBack ? 1 : Math.min(1, dt * CHASE_FOLLOW_RATE);
}

// Het invoerlaag-overzicht als data (#151): per situatie welke knop welke
// actie doet, en per toets in KEY_ACTIONS welke knop erbij hoort. Voor het
// besturingsoverzicht en voor tests die gaten en dubbele knoppen zoeken.
export function inputOverview() {
  const out = {};
  for (const [ctx, map] of Object.entries(PAD_MAPS)) {
    const rows = [];
    for (const s of PAD_BUTTONS) if (map[s]) rows.push({ slot: s, action: map[s], label: describe(map[s]) });
    const byAction = {};
    for (const r of rows) (byAction[r.action] = byAction[r.action] || []).push(r.slot);
    out[ctx] = { stick: map.stick, rows, duplicates: Object.entries(byAction).filter(([, v]) => v.length > 1).map(([action, slots]) => ({ action, slots })) };
  }
  return out;
}

// --- het acties-wiel (22-11, controller-review in het spel) ------------------
// Acties die in een situatie geen eigen knop hebben (de radio in een auto sinds #495, de filmcamera, andere kleren op 6, het
// waypoint op 5, de roepjes van Samen spelen in een voertuig, ...) staan in een wiel: houd Overzicht (View) 0,4 s ingedrukt, kies met
// de linkerstick of de D-pad, A bevestigt, B sluit, LB en RB bladeren. Een korte tik op Overzicht blijft de kaart. Met de tikstand
// (instelling tikStand, rennen/richten/beide) is geen houden nodig: dan opent een tik het wiel en staat de kaart er als eerste
// onderdeel in. Het wiel stuurt dezelfde toetsen als het toetsenbord (het spel kent alleen die), dus herbinden en opslaan veranderen
// niets. Een actie die in een situatie wel een eigen knop heeft (PAD_MAPS, PAD_COOP) komt daar niet in het wiel: elke actie heeft
// op elk moment precies één plek op het pad.
export const WHEEL_HOLD_MS = 400;
const WV = ['foot', 'hengelen'];
const WRIJ = ['vehicle', 'vehicleManual', 'bus', 'skutsje', 'trekker'];
const WLUCHT = ['heli', 'plane'];
// WHEEL_CTX: de situaties waarin het wiel opent (niet in menu's en minigames: daar is de kaartknop een gewone knop)
export const WHEEL_CTX = Object.freeze([...WV, ...WRIJ, ...WLUCHT, 'pigeon', 'train']);
export const WHEEL_GROUPS = Object.freeze({ spelen: 'Spelen', radio: 'Radio', wapens: 'Wapens', samen: 'Samen spelen' });
// id, de toets die het spel kent (shift: Shift erbij), het label, de groep, de situaties; samen: alleen in een echte Samen-spelen-sessie
export const WHEEL_ITEMS = Object.freeze([
  { id: 'kaart', key: 'm', label: 'Kaart', group: 'spelen', ctx: [], tapOnly: true },
  { id: 'radio', key: 'n', shift: true, label: 'Radio aan of uit', group: 'radio', ctx: [...WV, ...WRIJ, ...WLUCHT, 'pigeon', 'train'] },
  { id: 'zender', key: 'n', label: 'Volgende zender', group: 'radio', ctx: [...WV, ...WRIJ, ...WLUCHT, 'pigeon', 'train'] },
  { id: 'vorige-zender', key: 'n', alt: true, label: 'Vorige zender', group: 'radio', ctx: [...WV, ...WRIJ, ...WLUCHT, 'pigeon', 'train'] },
  { id: 'zenderwiel', action: 'radiowiel', label: 'Zenders kiezen', group: 'radio', ctx: [...WV, ...WRIJ, ...WLUCHT, 'pigeon', 'train'] },
  { id: 'kleren', key: '6', label: 'Andere kleren', group: 'spelen', ctx: [...WV, ...WRIJ] },
  { id: 'film', key: 'v', label: 'Filmcamera', group: 'spelen', ctx: [...WV, ...WRIJ, 'heli'] },
  { id: 'eerstepersoon', key: 'c', label: 'Eerste persoon', group: 'spelen', ctx: [...WV, ...WRIJ, ...WLUCHT] },
  { id: 'waypoint', key: '5', label: 'Routepunt naar je doel', group: 'spelen', ctx: [...WV, ...WRIJ, ...WLUCHT] },
  { id: 'alarm', key: 'p', label: 'Alarmlichten', group: 'spelen', ctx: ['vehicle', 'vehicleManual', 'bus', 'trekker'] },
  { id: 'overslaan', key: 'o', label: 'Verhaalstap overslaan', group: 'spelen', ctx: [...WV, 'vehicle', 'vehicleManual', 'trekker'] },
  { id: 'garage', key: 'r', label: 'Lak of garagemenu', group: 'spelen', ctx: [...WV, 'vehicle', 'vehicleManual'] },
  { id: 'kusje', key: 'k', label: 'Kusje', group: 'spelen', ctx: WV },
  { id: 'groeten', key: '0', label: 'Groeten of aanspreken', group: 'spelen', ctx: WV },   // golf4-g2 (praatteruglive.js)
  // vrij wisselen (V5f, freeswap.js): B op het toetsenbord. Te voet heeft elke knop al een taak en in Samen spelen is B "bij de groep komen"
  // (PAD_COOP foot: D-pad omhoog), dus op de controller staat het hier, alleen buiten een sessie (solo).
  { id: 'wisselen', key: 'b', label: 'Wissel Tammo en Tessa', group: 'spelen', ctx: WV, solo: true },
  { id: 'busdienst', key: 'g', label: 'Busdienst overnemen', group: 'spelen', ctx: ['bus'] },
  // de kadedienst (activities.js, kwaliteitsronde 0.70 S11): alleen in een rondvaartboot (opts.rondvaartboot), niet in elke auto
  { id: 'kadedienst', key: 'g', label: 'Kadedienst starten', group: 'spelen', ctx: ['vehicle'], rondvaartboot: true },
  // een losse trekker (voertuigbediening.js, golf4-g1 B5): T (hef) zit op LB, de aftakas (G) staat in het wiel
  { id: 'aftakas', key: 'g', label: 'Aftakas van de trekker', group: 'spelen', ctx: ['vehicle', 'vehicleManual'], trekker: true },
  { id: 'vasthouden', key: '-', label: 'Snelheid vasthouden', group: 'spelen', ctx: ['vehicle', 'vehicleManual', 'bus', 'trekker'] },
  { id: 'cabinecamera', key: 'c', label: 'Cabinecamera', group: 'spelen', ctx: ['train'] },
  { id: 'slaan', key: '1', label: 'Slaan', group: 'wapens', ctx: WV },
  { id: 'pistool', key: '2', label: 'Pistool', group: 'wapens', ctx: WV },
  { id: 'geweer', key: '3', label: 'Geweer', group: 'wapens', ctx: WV },
  { id: 'gooien', key: '4', label: 'Gooien', group: 'wapens', ctx: WV },
  { id: 'kom-hier', key: '7', label: 'Kom hier', group: 'samen', ctx: [...WRIJ, ...WLUCHT, 'pigeon', 'train'], samen: true },
  { id: 'help', key: '8', label: 'Help!', group: 'samen', ctx: [...WRIJ, ...WLUCHT, 'pigeon', 'train'], samen: true },
  { id: 'kijk-daar', key: '9', label: 'Kijk daar', group: 'samen', ctx: [...WRIJ, ...WLUCHT, 'pigeon', 'train'], samen: true },
  { id: 'zinnen', key: 't', label: 'Snelle zinnen', group: 'samen', ctx: ['hengelen', 'vehicleManual', 'bus', 'skutsje', 'heli', 'plane', 'pigeon'], samen: true },
]);

// Heeft de situatie al een eigen knop voor deze toets (zonder Shift)? Dan hoort hij niet ook in het wiel.
function directKey(ctx, key, samen) {
  const map = PAD_MAPS[ctx] || FOOT;
  const co = (samen && PAD_COOP[ctx]) || {};
  return PAD_BUTTONS.some((s) => (Object.hasOwn(co, s) ? co[s] : map[s]) === key);
}

// De onderdelen van het wiel in een situatie, per groep (pagina): [{ id, title, items: [...] }]. tap: de tikstand, dan staat de kaart erin.
export function wheelItemsFor(ctx, { samen = false, tap = false, rondvaartboot = false, trekker = false } = {}) {
  if (!WHEEL_CTX.includes(ctx)) return [];
  const pages = [];
  for (const [g, title] of Object.entries(WHEEL_GROUPS)) {
    const items = WHEEL_ITEMS.filter((it) => it.group === g && (it.tapOnly ? tap : it.ctx.includes(ctx)) && (!it.samen || samen) && (!it.solo || !samen) && (!it.rondvaartboot || rondvaartboot) && (!it.trekker || trekker) && (it.shift || it.alt || it.action || it.tapOnly || !directKey(ctx, it.key, samen)));
    if (items.length) pages.push({ id: g, title, items });
  }
  return pages;
}
// Welk onderdeel staat voor deze toets (token zoals het in een hint staat) in het wiel van deze situatie? Voor de hints: "houd Overzicht".
export function padWheelFor(token, ctx) {
  const k = tokenKey(token);
  for (const p of wheelItemsFor(ctx, { samen: true, rondvaartboot: true })) for (const it of p.items) if (it.key === k && !it.shift) return it;
  // een onderdeel dat alleen buiten een sessie in het wiel staat (vrij wisselen met B)
  for (const p of wheelItemsFor(ctx, { samen: false })) for (const it of p.items) if (it.solo && it.key === k && !it.shift) return it;
  return null;
}

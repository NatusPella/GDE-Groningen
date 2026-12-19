// Greeptabel en gebruiksbogen voor voorwerpen in de hand (#1460, docs/ANIMATIE-OBJECTEN.md): per voorwerp waar de hand het vastpakt, welk punt
// naar de mond of het oor gaat, hoe ver het kantelt en hoe vaak je kunt nippen of happen. Pure data en wiskunde, zonder three.js en zonder
// allocaties per beeld (alle functies schrijven in een meegegeven `out`), zodat de test, de galerij en het spel dezelfde getallen gebruiken.
//
// Assen: alles in de assen van de mens (x voor, y omhoog, z naar rechts; de linkerhand spiegelt z) en in meters bij lengte 1 van de gewone
// mens (de mesh schaalt mee). Een voorwerp heeft zijn eigen assen: y = de lange as (bij een beker de opening, bij eten het eind dat in de
// mond gaat), de oorsprong in het midden. De rechterhand pakt het voorwerp aan de kant +z (G), de handpalm kijkt dus naar -z; de linkerhand
// spiegelt dat. De kanteling zit om z: een positieve hoek buigt de top naar de mens toe (-x), zoals een beker bij een slok.
//
// Koppeling met de modulaire mens (modularpeople.js, bovenlijflaag drink/eat/phone/bag): handprops.js `handUpperAction`; de lijst hieronder
// is de enige plek waar een voorwerp, zijn greep en zijn bogen staan.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

// Wat er te drinken en eten is (volgorde = netwerk-variant 1..7 bij animstate.js encodeUpper; alleen achteraan toevoegen). Zonder variant
// (0) kiest elke speler hetzelfde voorwerp uit het zaad van de figuur (pickItem): daardoor zien host en gast dezelfde beker.
export const ITEMS = {
  drink: ['beker', 'mok', 'glas', 'fles', 'blikje', 'bidon', 'herbruikfles', 'thermos'],   // de achtste (thermos) kiest alleen het zaad: het net heeft 3 bits (1..7)
  eat: ['broodje', 'kroket', 'frietzak', 'ijsje', 'appel', 'haring', 'pizzapunt'],
};

// Per voorwerp (maten in m): act = drink | eat; h = lengte langs y; r = straal; G = greeppunt voor de rechterhand (voorwerp-assen);
// grip = vingerpose (cup = vingers om een ronde vorm, pincet = duim en wijsvinger, vuist = gesloten greep, open = vlakke hand);
// lip = het punt dat de lippen raakt (bij een beker de rand aan de kant van de mens); tilt = de kanteling tijdens het contact (rad); rest = de
// kanteling in rust (hand laag); n = aantal slokken of happen per voorwerp; sipT/biteT = duur van het contact (s); tris = de budgetten.
const T = (id, o) => ({ id, ...o, G: o.G, lip: o.lip });
export const SPECS = {
  beker: T('beker', { act: 'drink', label: 'koffiebeker', h: 0.11, r: 0.034, G: [0, -0.005, 0.034], lip: [-0.033, 0.055, 0], grip: 'cup', tilt: 0.75, rest: 0.0, n: 4, sipT: 1.8 }),
  mok: T('mok', { act: 'drink', label: 'mok', h: 0.095, r: 0.04, G: [0, 0, 0.062], lip: [-0.039, 0.0475, 0], grip: 'vuist', tilt: 0.8, rest: 0.0, n: 4, sipT: 1.9 }),
  glas: T('glas', { act: 'drink', label: 'bierglas', h: 0.14, r: 0.036, G: [0, -0.01, 0.036], lip: [-0.035, 0.07, 0], grip: 'cup', tilt: 0.85, rest: 0.0, n: 5, sipT: 1.8 }),
  fles: T('fles', { act: 'drink', label: 'flesje', h: 0.2, r: 0.03, G: [0, -0.03, 0.03], lip: [0, 0.1, 0], grip: 'cup', tilt: 1.15, rest: 0.0, n: 4, sipT: 2.0 }),
  bidon: T('bidon', { act: 'drink', label: 'bidon', h: 0.26, r: 0.037, G: [0, -0.02, 0.037], lip: [0, 0.112, 0], grip: 'cup', tilt: 1.1, rest: 0.0, n: 5, sipT: 2.0, cap: true }),
  herbruikfles: T('herbruikfles', { act: 'drink', label: 'herbruikbare drinkfles', h: 0.3, r: 0.033, G: [0, -0.04, 0.033], lip: [0, 0.14, 0], grip: 'cup', tilt: 1.2, rest: 0.0, n: 6, sipT: 2.1, cap: true }),
  thermos: T('thermos', { act: 'drink', label: 'thermosfles', h: 0.25, r: 0.04, G: [0, -0.04, 0.04], lip: [-0.025, 0.125, 0], grip: 'cup', tilt: 1.0, rest: 0.0, n: 4, sipT: 2.2, cap: true }),
  blikje: T('blikje', { act: 'drink', label: 'blikje', h: 0.122, r: 0.033, G: [0, -0.005, 0.033], lip: [-0.027, 0.061, 0], grip: 'cup', tilt: 0.95, rest: 0.0, n: 4, sipT: 1.7 }),
  broodje: T('broodje', { act: 'eat', label: 'broodje', h: 0.13, r: 0.035, G: [0, -0.03, 0.03], lip: [0, 0.065, 0], grip: 'vuist', tilt: 1.15, rest: 0.45, n: 4, biteT: 1.2 }),
  kroket: T('kroket', { act: 'eat', label: 'kroket', h: 0.12, r: 0.02, G: [0, -0.03, 0.02], lip: [0, 0.06, 0], grip: 'pincet', tilt: 1.15, rest: 0.45, n: 4, biteT: 1.2 }),
  frietzak: T('frietzak', { act: 'eat', label: 'frietzak', h: 0.27, r: 0.04, G: [0, -0.04, 0.032], lip: [0, 0.125, 0], grip: 'cup', tilt: 0.5, rest: 0.25, n: 6, biteT: 1.0 }),
  ijsje: T('ijsje', { act: 'eat', label: 'ijsje', h: 0.162, r: 0.03, G: [0, -0.04, 0.02], lip: [-0.02, 0.07, 0], grip: 'vuist', tilt: 0.8, rest: 0.2, n: 5, biteT: 1.1 }),
  appel: T('appel', { act: 'eat', label: 'appel', h: 0.08, r: 0.04, G: [0, -0.005, 0.04], lip: [0, 0.04, 0], grip: 'cup', tilt: 1.2, rest: 0.4, n: 4, biteT: 1.3 }),
  haring: T('haring', { act: 'eat', label: 'haring', h: 0.2, r: 0.02, G: [0, -0.065, 0.012], lip: [0, 0.1, 0], grip: 'pincet', tilt: 2.2, rest: 3.0, n: 2, biteT: 1.6 }),
  pizzapunt: T('pizzapunt', { act: 'eat', label: 'pizzapunt', h: 0.2, r: 0.07, G: [0, -0.07, 0.006], lip: [0, 0.1, 0], grip: 'pincet', tilt: 1.0, rest: 0.4, n: 4, biteT: 1.3 }),
  telefoon: T('telefoon', { act: 'phone', label: 'telefoon', h: 0.145, r: 0.034, G: [0, 0, 0.0095], lip: [0, 0.055, -0.0095], grip: 'vuist', tilt: 0.12, rest: 0.0, n: 1 }),
  stok: T('stok', { act: 'stok', label: 'wandelstok', h: 0.92, r: 0.01, G: [0.03, 0.385, 0], lip: null, grip: 'vuist', tilt: 0, rest: 0, n: 1, budget: 200 }),
  rollator: T('rollator', { act: 'rollator', label: 'rollator', h: 0.9, r: 0.3, G: [-0.3, 0.96, 0.25], lip: null, grip: 'vuist', tilt: 0, rest: 0, n: 1, budget: 1200, two: true, handles: [[-0.31, 0.96, 0.27], [-0.31, 0.96, -0.27]] }),
  tas: T('tas', { act: 'bag', label: 'boodschappentas', h: 0.27, r: 0.11, G: [0, 0.15, 0], lip: null, grip: 'vuist', tilt: 0, rest: 0, n: 1 }),
};
// Grepen van voorwerpen die elders worden gebouwd (data voor de inventaris en de galerij; de plaatsing doen cutscenegrip.js en de
// wapenhouder): bron en hand staan erbij zodat een nieuwe plek dezelfde greep kan gebruiken.
export const OTHER_GRIPS = {
  paraplu: { hand: 'L', bone: 'elbowL (oude rig)', grip: 'vuist', note: 'alleen de oude rig; de modulaire mens heeft geen paraplu (inventaris 7.8)' },
  hondenlijn: { hand: 'L', bone: 'geen', grip: 'pincet', note: 'lijn naar een vast punt, niet naar de hand (wildlife.js updateLeash)' },
  gitaar: { hand: 'RL', bone: 'WristR/WristL', grip: 'vuist', note: 'propregister.js GUITAR_GRIP, modularReachWorld' },
  wapen: { hand: 'R', bone: 'WristR', grip: 'vuist', note: 'MODULAR_GRIP_AT, setHeldWeapon; steunhand modularHandOnRod' },
  hengel: { hand: 'R', bone: 'WristR', grip: 'vuist', note: 'hengelpose.js, ROD_GEO' },
};

export const itemsOf = (act) => ITEMS[act] || null;
// Het voorwerp van deze figuur: variant 1..n uit het net (animstate.js upperItem), anders uit het zaad (iedereen rekent hetzelfde).
export function pickItem(act, seed, variant = 0) {
  const list = ITEMS[act];
  if (!list) return act === 'phone' ? 'telefoon' : act === 'bag' ? 'tas' : act === 'stok' ? 'stok' : act === 'rollator' ? 'rollator' : null;
  const i = variant > 0 && variant <= list.length ? variant - 1 : Math.floor((((Math.sin((seed | 0) * 12.9898 + (act === 'eat' ? 7 : 3) * 78.233) * 43758.5453) % 1 + 1) % 1) * list.length);
  return list[i];
}
export const variantOf = (act, item) => { const i = ITEMS[act] ? ITEMS[act].indexOf(item) : -1; return i < 0 ? 0 : i + 1; };

// ---- de cyclus van een slok of hap --------------------------------------------------------------------------------------------------
// Een ronde per slok of hap: omhoog (UP), contact (contact: slok of hap), omlaag (DOWN), rust (kauwen of even wachten). Na `n` rondes is het
// voorwerp op en blijft de hand laag (klaar, KLAAR seconden); dan komt er een nieuw voorwerp. Alles een functie van t (s), zodat
// een gast of een test dezelfde stand rekent.
export const UP = 0.9, DOWN = 0.9, REST = { drink: 1.2, eat: 2.6 }, KLAAR = 3.5;
export const roundDur = (spec) => UP + (spec.act === 'eat' ? spec.biteT : spec.sipT) + DOWN + REST[spec.act];
export const periodOf = (spec) => spec.n * roundDur(spec) + KLAAR;
// out: ph (0 omhoog, 1 contact, 2 omlaag, 3 rust, 4 klaar), up (0..1 de weg van laag naar mond), tip (0..1 de kanteling of de hap), jaw (0..1 mond
// open), chew (0..1 kauwen), fill (1 vol .. 0 leeg), stage (0..3: de vorm van het voorwerp: 3 vol .. 0 op), round (0..n-1), shown (is het voorwerp er)
export function consumptie(spec, t, out) {
  out = out || { ph: 4, up: 0, tip: 0, jaw: 0, chew: 0, fill: 1, stage: 3, round: 0, shown: true };
  const cT = spec.act === 'eat' ? spec.biteT : spec.sipT, R = roundDur(spec), per = periodOf(spec);
  const tt = ((Number.isFinite(t) ? t : 0) % per + per) % per;
  const done = tt >= spec.n * R;
  const round = done ? spec.n - 1 : Math.floor(tt / R), c = done ? R : tt - round * R;
  out.round = round;
  out.shown = !(done && tt - spec.n * R > KLAAR - 0.6);   // het laatste halve seconde van de pauze is het voorwerp weg: het nieuwe is er bij de volgende ronde
  let up = 0, tip = 0, jaw = 0, chew = 0, ph = 3, frac = 0;
  if (done) { ph = 4; frac = 1; }
  else if (c < UP) { ph = 0; up = sstep(0, UP, c); }
  else if (c < UP + cT) {
    ph = 1; up = 1; const k = (c - UP) / cT;
    frac = sstep(0.25, 0.75, k);   // het drinken of afbijten zelf in het midden van het contact
    tip = spec.act === 'drink' ? sstep(0, 0.28, k) * (1 - sstep(0.78, 1, k)) : sstep(0, 0.2, k);
    jaw = spec.act === 'eat' ? sstep(0, 0.3, k) * (1 - sstep(0.45, 0.62, k)) : 0;   // mond open voor de hap, dicht om af te bijten
    if (spec.act === 'eat') tip = 1;
  } else if (c < UP + cT + DOWN) {
    ph = 2; const k = (c - UP - cT) / DOWN; up = 1 - sstep(0, 1, k); frac = 1;
    if (spec.act === 'eat') { chew = 1; jaw = 0.18 * (0.5 + 0.5 * Math.sin(k * 6.28 * 2.2)); }
  } else {
    ph = 3; frac = 1;
    if (spec.act === 'eat') { chew = 1 - sstep(REST.eat - 0.4, REST.eat, c - UP - cT - DOWN); jaw = 0.18 * chew * (0.5 + 0.5 * Math.sin((c - UP - cT) * 6.28 * 2.2)); }
  }
  out.ph = ph; out.up = up; out.tip = tip; out.jaw = jaw; out.chew = chew;
  const eaten = done ? 1 : (round + frac) / spec.n;
  out.fill = clamp(1 - eaten, 0, 1);
  out.stage = Math.min(3, Math.max(0, Math.ceil(out.fill * 3 - 1e-6)));
  return out;
}

// ---- de plaats van het voorwerp -----------------------------------------------------------------------------------------------------
// Draaiing van het voorwerp (rad, om z) bij de stand c van de cyclus: van de rustkanteling naar de gebruiksbasis (0,15) terwijl de hand
// omhoog gaat, daarbovenop de kanteling van de slok of de hap.
export const BASE_TILT = 0.15;
export function tiltAt(spec, c) {
  const use = spec.act === 'eat' ? spec.tilt : BASE_TILT;
  return spec.rest + (use - spec.rest) * c.up + (spec.act === 'drink' ? (spec.tilt - BASE_TILT) * c.tip : 0);
}
// Het punt van een voorwerp-lokaal punt p na een draaiing om z (hoek a, de mens-assen) en een spiegeling voor links (z -> -z): p' = Rz(a) * p
export function rotZ(p, a, out, side = 1) {
  const s = Math.sin(a), co = Math.cos(a), x = p[0], y = p[1], z = p[2] * side;
  out[0] = co * x - s * y; out[1] = s * x + co * y; out[2] = z;
  return out;
}
// Waar de handpalm moet zijn (mens-assen) als het voorwerp met zijn `lip`-punt op `mouth` rust: palm = mouth - R*(lip - G). `low` = de handpalm
// in rust (laag langs het lichaam); `bow` = hoeveel de hand op het midden van de weg naar buiten en voren zwenkt (de elleboog gaat mee). side = 1 rechts, -1 links.
const _a = [0, 0, 0], _b = [0, 0, 0];
export function palmTarget(spec, c, mouth, low, side, out, bow = 0.05, lipAt = null) {
  const a = tiltAt(spec, c);
  const lip = rotZ(lipAt || spec.lip || [0, 0, 0], a, _a, side), G = rotZ(spec.G, a, _b, side);
  const goal0 = mouth[0] - lip[0] + G[0], goal1 = mouth[1] - lip[1] + G[1], goal2 = mouth[2] - lip[2] + G[2];
  const k = c.up, arc = Math.sin(Math.PI * k) * bow;
  out[0] = low[0] + (goal0 - low[0]) * k + arc; out[1] = low[1] + (goal1 - low[1]) * k; out[2] = low[2] + (goal2 - low[2]) * k + arc * side;
  return out;
}
// De oorspronkelijke plek van het voorwerp (de oorsprong) uit de handpalm: origin = palm - R*G
export function originFromPalm(spec, a, palm, side, out) {
  const G = rotZ(spec.G, a, _b, side);
  out[0] = palm[0] - G[0]; out[1] = palm[1] - G[1]; out[2] = palm[2] - G[2];
  return out;
}

// ---- eenvoudige twee-bot-IK (analytisch, zonder solver) --------------------------------------------------------------------------------
// Schouder S en doel T (3 getallen), bovenarm a en onderarm b (m), pole = de richting waarheen de elleboog wijst. Schrijft de elleboog E en
// de gehaalde pols W (op het doel, of op de rand van het bereik) en geeft true als het doel binnen het bereik lag. ~0,3 microseconde.
// Dit is de pure kern van wat ikTo/poleTo in modularpeople.js met three doen; de test en de galerij gebruiken hem om te zien of een greeppunt
// bereikbaar is (arm langer of korter met de lichaamsbouw) zonder een skelet.
export function twoBoneIK(S, Tg, a, b, pole, E, W) {
  let dx = Tg[0] - S[0], dy = Tg[1] - S[1], dz = Tg[2] - S[2];
  let d = Math.hypot(dx, dy, dz);
  const reach = a + b - 1e-4, near = Math.abs(a - b) + 1e-4;
  const ok = d <= reach && d >= near;
  if (d < 1e-9) { dx = 1; dy = 0; dz = 0; d = 1e-9; }
  const dd = clamp(d, near, reach), ux = dx / d, uy = dy / d, uz = dz / d;
  const along = (a * a - b * b + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, a * a - along * along));
  // de poolrichting loodrecht op de as
  const pd = pole[0] * ux + pole[1] * uy + pole[2] * uz;
  let px = pole[0] - pd * ux, py = pole[1] - pd * uy, pz = pole[2] - pd * uz;
  const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
  E[0] = S[0] + ux * along + px * h; E[1] = S[1] + uy * along + py * h; E[2] = S[2] + uz * along + pz * h;
  W[0] = S[0] + ux * dd; W[1] = S[1] + uy * dd; W[2] = S[2] + uz * dd;
  return ok;
}

// ---- budgetten voor de voorwerpen (handprops.js bouwt ze; de test telt) --------------------------------------------------------------------
export const PROP_TRI_BUDGET = 400;
// Loophulpen (stok en rollator): waar het voorwerp staat ten opzichte van de mens (mens-assen, m) en hoeveel de romp voorover leunt (rad)
export const AID = { stok: { lean: 0.05, swing: 0.16, len: 0.92 }, rollator: { at: [0.46, 0, 0], lean: 0.4 } };

// Eén animatie-state-machine voor elke mens (ADR 0051): speler, voorbijgangers, cutscene-acteurs en medespelers in Samen spelen.
// Pure data en logica, zonder three.js en zonder allocaties per beeld. De machine kiest de toestand (state) uit parameters
// (snelheid, grond, water, voertuig, cutscene), mengt bij elke wissel over een vaste duur per overgang, legt vast welke lagen
// (bovenlijf, ademhaling, blik, lipsync, knipperen) en welke IK per toestand aan staan, en past in een paar getallen voor het netwerk.
// De animatie zelf (clips van het pack of procedurele houdingen) leest het resultaat: state, vorige state, mengfactor, genormaliseerde
// tijd en de gewichten van de loopruimte (blend space).
//
// Samen spelen: alleen state-id, snelheid, richting en genormaliseerde tijd gaan over het netwerk (encodeAnimState, 4 bytes); de rest
// leidt elke speler lokaal af (zie docs/COOP-GAST.md).

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

// ---- toestanden ------------------------------------------------------------------------------------
// loop: de clip herhaalt; ik: welke IK als nabewerking aan staat (feet = voeten op de grond, hands = handen aan stuur of stang,
// seat = heup op de zitting); layers: welke lagen in deze toestand mogen (upper = bovenlijf met masker, breath/look/lips/blink additief).
const ALL = { breath: true, look: true, lips: true, blink: true };
export const STATES = {
  idle: { loop: true, ik: { feet: true }, layers: { upper: true, ...ALL } },
  locomotion: { loop: true, ik: { feet: true }, layers: { upper: true, ...ALL }, blend: 'speed' },
  sprint: { loop: true, ik: { feet: true }, layers: { look: true, blink: true, breath: true } },
  start: { loop: false, dur: 0.35, ik: { feet: true }, layers: { upper: true, ...ALL } },
  stop: { loop: false, dur: 0.4, ik: { feet: true }, layers: { upper: true, ...ALL } },
  turn: { loop: false, dur: 0.5, ik: { feet: true }, layers: { upper: true, ...ALL } },
  jump: { loop: false, dur: 0.3, ik: {}, layers: { blink: true } },
  fall: { loop: true, ik: {}, layers: { blink: true } },
  land: { loop: false, dur: 0.3, ik: { feet: true }, layers: { blink: true, breath: true } },
  swim: { loop: true, ik: {}, layers: { look: true, blink: true, breath: true } },
  climb: { loop: true, ik: {}, layers: { blink: true } },
  sit: { loop: true, ik: { seat: true }, layers: { upper: true, ...ALL } },
  drive: { loop: true, ik: { hands: 'wheel', seat: true }, layers: { ...ALL } },
  ride: { loop: true, ik: { hands: 'bars', feet: 'pedals' }, layers: { look: true, blink: true, breath: true, lips: true } },
  enter: { loop: false, dur: 0.8, ik: {}, layers: { blink: true, breath: true } },
  exit: { loop: false, dur: 0.8, ik: { feet: true }, layers: { blink: true, breath: true } },
  knockdown: { loop: false, dur: 2.4, ik: {}, layers: {} },   // de val (UAL Death01, zonder bloed; besluit eigenaar 23-11)
  getup: { loop: false, dur: 1.2, ik: { feet: true }, layers: { blink: true, breath: true } },
  emote: { loop: false, dur: 1.8, ik: { feet: true }, layers: { ...ALL } },
  cutscene: { loop: true, ik: { feet: true }, layers: { upper: true, ...ALL } },
  // #1310: bukken, een deur of knop bedienen, iets pakken en duwen (achteraan: het id gaat over het net)
  crouch: { loop: true, ik: { feet: true }, layers: { look: true, blink: true, breath: true } },
  interact: { loop: false, dur: 0.9, ik: { feet: true }, layers: { blink: true, breath: true, look: true } },
  pickup: { loop: false, dur: 1.1, ik: { feet: true }, layers: { blink: true, breath: true, look: true } },
  push: { loop: true, ik: { feet: true }, layers: { blink: true, breath: true, look: true } },
};
export const STATE_IDS = Object.keys(STATES);            // volgorde = netwerk-id; alleen achteraan toevoegen
// Bovenlijflagen (met een botmasker: borst, armen, nek en hoofd; benen en heup blijven van de basislaag).
// De volgorde is het netwerk-id van de laag (zie encodeUpper): alleen achteraan toevoegen.
export const UPPER = ['none', 'carry', 'phone', 'talk', 'gesture', 'wave', 'drink', 'eat', 'aim', 'bag', 'stok', 'rollator'];   // stok en rollator (#1460): achteraan toegevoegd, het id gaat over het net
// Per bovenlijfactie (docs/ANIMATIE-LAGEN.md): prio (hoger wint), fadeIn en fadeOut in seconden, hands (welke handen: 'R', 'L' of 'RL'),
// bases = de toestanden waarop de actie mag meedraaien (zonder bases: de toestanden met layers.upper). Een actie die op de nieuwe
// toestand niet past (zwemmen, vallen, instappen) valt weg met haar eigen fadeOut. Eén actie tegelijk: de hoogste prio wint, bij gelijke
// prio de nieuwste.
const MOVING = ['idle', 'locomotion', 'sprint', 'start', 'stop', 'turn', 'land'];
export const UPPER_ACTIONS = {
  carry: { prio: 4, fadeIn: 0.4, fadeOut: 0.4, hands: 'RL', bases: [...MOVING, 'sit'] },
  phone: { prio: 2, fadeIn: 0.45, fadeOut: 0.45, hands: 'R', bases: ['idle', 'locomotion', 'start', 'stop', 'turn', 'sit'] },
  talk: { prio: 0, fadeIn: 0.25, fadeOut: 0.25, hands: 'RL' },
  gesture: { prio: 1, fadeIn: 0.25, fadeOut: 0.25, hands: 'RL' },
  wave: { prio: 3, fadeIn: 0.2, fadeOut: 0.3, hands: 'R', bases: ['idle', 'locomotion', 'start', 'stop', 'turn', 'sit'] },
  drink: { prio: 3, fadeIn: 0.5, fadeOut: 0.5, hands: 'R', bases: ['idle', 'locomotion', 'start', 'stop', 'turn', 'sit'] },
  eat: { prio: 3, fadeIn: 0.5, fadeOut: 0.5, hands: 'R', bases: ['idle', 'locomotion', 'start', 'stop', 'turn', 'sit'] },
  aim: { prio: 5, fadeIn: 0.12, fadeOut: 0.2, hands: 'RL', bases: MOVING },
  bag: { prio: 1, fadeIn: 0.4, fadeOut: 0.4, hands: 'R', bases: MOVING },
  stok: { prio: 2, fadeIn: 0.5, fadeOut: 0.5, hands: 'R', bases: MOVING },
  rollator: { prio: 4, fadeIn: 0.6, fadeOut: 0.6, hands: 'RL', bases: MOVING },
};
export const UPPER_MASK = ['Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'ShoulderL', 'UpperArmL', 'LowerArmL', 'WristL', 'ShoulderR', 'UpperArmR', 'LowerArmR', 'WristR'];

// #1520: vanaf dit deel van de opstaaclip mag beweging hem afbreken; ervoor houdt de machine de opstaaclip vast (zie moveLocked)
export const GETUP_ABORT_FROM = 0.55;
// Moet de beweging nu wachten op een one-shot? Waar of niet: de beller (gameplay, cutscene) houdt het lopen vast zolang dit waar is.
// De val en het eerste deel van het opstaan zijn vergrendeld; daarna breekt beweging het opstaan af. enter en exit blijven aan de
// instapregels van het voertuig (vehicle/enter.js).
export function moveLocked(sm) {
  const n = STATE_IDS[sm.s];
  if (n === 'knockdown') return true;
  if (n === 'getup') return sm.t < GETUP_ABORT_FROM * STATES.getup.dur;
  return false;
}

// ---- overgangen ------------------------------------------------------------------------------------
// Van boven naar beneden: de eerste die past wint. from '*' = vanuit elke toestand (behalve to zelf). fade = mengduur in seconden; 0 mag
// alleen voor een harde knip (cutscene, of een toestand die zelf een beweging is die op 0 begint). done = de vorige niet-lus-toestand is klaar.
const T = (from, to, when, fade) => ({ from, to, when, fade });
export const TRANSITIONS = [
  T('*', 'cutscene', (p) => p.cutscene, 0),
  T('cutscene', 'idle', (p) => !p.cutscene, 0.3),
  T('*', 'knockdown', (p) => p.knocked && !p.down, 0.12),
  T('knockdown', 'getup', (p, s) => s.done && !p.knocked, 0.3),   // wie uitgeschakeld blijft (dood, opgepakt) blijft liggen
  T('getup', 'idle', (p, s) => s.done, 0.3),
  // #1520: wie na een val al loopt breekt het opstaan netjes af (korte blend) in plaats van de opstaaclip onder het lopen te laten doorspelen
  T('getup', 'start', (p, s) => p.speed > 0.3 && s.t >= GETUP_ABORT_FROM * STATES.getup.dur, 0.2),
  T('*', 'enter', (p, s) => p.vehicle && !s.inVehicle && !p.seated, 0.2),
  T('enter', 'drive', (p, s) => s.done && !!p.vehicle && p.vehicle !== 'bike', 0.25),   // #1605 punt 33: elk ander voertuig dan de fiets (bus, boot, trekker) zit achter een stuur
  T('enter', 'ride', (p, s) => s.done && p.vehicle === 'bike', 0.25),
  T('enter', 'exit', (p) => !p.vehicle, 0.2),   // #1605 punt 33: wie uitstapt tijdens het instappen (voertuig weg, teleport) bleef anders in 'enter' hangen
  T('drive', 'exit', (p) => !p.vehicle, 0.2),
  T('ride', 'exit', (p) => !p.vehicle, 0.2),
  T('exit', 'idle', (p, s) => s.done, 0.3),
  T('*', 'swim', (p) => p.water && !p.vehicle, 0.35),
  T('swim', 'climb', (p) => p.climbing, 0.25),
  T('swim', 'idle', (p) => !p.water, 0.35),
  T('*', 'climb', (p) => p.climbing && !p.water, 0.25),
  T('climb', 'idle', (p) => !p.climbing, 0.3),
  T('*', 'sit', (p) => p.seated && !p.vehicle, 0.5),
  T('sit', 'idle', (p) => !p.seated, 0.5),
  T('*', 'jump', (p) => p.jump && p.grounded, 0.08),
  T('jump', 'fall', (p, s) => s.done, 0.15),
  T('*', 'fall', (p) => !p.grounded && p.vy < -2.5, 0.2),
  T('fall', 'land', (p) => p.grounded, 0.06),
  T('land', 'locomotion', (p, s) => s.done && p.speed > 0.3, 0.2),
  T('land', 'idle', (p, s) => s.done, 0.2),
  // #1310: bukken, bedienen, pakken en duwen; elke overgang mengt kort (0,12 tot 0,2 s) en alleen op de grond, buiten voertuig, water en stoel
  T('*', 'crouch', (p) => !!p.crouch && p.grounded && !p.vehicle && !p.seated && !p.water && !p.climbing, 0.15),
  T('crouch', 'idle', (p) => !p.crouch, 0.2),
  T('*', 'interact', (p) => p.interact === 'open' && p.speed < 0.3 && p.grounded && !p.vehicle, 0.12),
  T('interact', 'idle', (p, s) => s.done, 0.2),
  T('*', 'pickup', (p) => p.interact === 'pickup' && p.speed < 0.3 && p.grounded && !p.vehicle, 0.12),
  T('pickup', 'idle', (p, s) => s.done, 0.2),
  T('*', 'push', (p) => !!p.push && p.grounded && !p.vehicle && !p.water && !p.climbing, 0.15),
  T('push', 'idle', (p) => !p.push, 0.2),
  T('*', 'emote', (p) => !!p.emote && p.speed < 0.3, 0.2),
  T('emote', 'idle', (p, s) => s.done, 0.2),
  T('locomotion', 'sprint', (p) => p.speed > 6.5, 0.2),
  T('sprint', 'locomotion', (p) => p.speed < 6.0, 0.2),
  T('idle', 'start', (p) => p.speed > 0.3, 0.12),
  T('start', 'locomotion', (p, s) => s.done || p.speed > 2, 0.18),
  T('start', 'idle', (p) => p.speed < 0.1, 0.2),
  T('locomotion', 'stop', (p) => p.speed < 0.15, 0.15),
  T('stop', 'idle', (p, s) => s.done, 0.2),
  T('stop', 'locomotion', (p) => p.speed > 0.4, 0.2),
  T('idle', 'turn', (p) => Math.abs(p.turn) > 1.2 && p.speed < 0.3, 0.15),
  T('turn', 'idle', (p, s) => s.done, 0.2),
  T('turn', 'start', (p) => p.speed > 0.3, 0.15),
];
// Toestanden die een harde knip mogen krijgen (fade 0): een cutscene neemt het beeld over.
const CUT_OK = new Set(['cutscene']);

// Gecompileerd per bron-state (indices), zodat stepAnimState geen strings vergelijkt en niets aanmaakt.
const IDX = Object.fromEntries(STATE_IDS.map((s, i) => [s, i]));
const BY_FROM = STATE_IDS.map((s) => TRANSITIONS.filter((t) => (t.from === '*' ? t.to !== s : t.from === s)).map((t) => ({ to: IDX[t.to], when: t.when, fade: t.fade })));

// Controle op de tabel (voor de test): bestaande toestanden, geen knip zonder reden, elke toestand bereikbaar en weer te verlaten.
export function validateTransitions() {
  const errors = [];
  for (const t of TRANSITIONS) {
    if (t.from !== '*' && !(t.from in STATES)) errors.push(`onbekende bron ${t.from}`);
    if (!(t.to in STATES)) errors.push(`onbekend doel ${t.to}`);
    if (!(t.fade > 0) && !CUT_OK.has(t.to)) errors.push(`overgang ${t.from} -> ${t.to} zonder menging`);
  }
  for (const s of STATE_IDS) {
    if (s !== 'idle' && !TRANSITIONS.some((t) => t.to === s)) errors.push(`${s} is onbereikbaar`);
    if (!BY_FROM[IDX[s]].length) errors.push(`${s} heeft geen uitweg`);
  }
  return errors;
}

// ---- runtime ---------------------------------------------------------------------------------------
export function createAnimState(state = 'idle') {
  return {
    s: IDX[state] ?? 0, prev: IDX[state] ?? 0, k: 1, fade: 0,   // k: 0..1 van vorige naar huidige
    t: 0, nt: 0, done: false,                                    // seconden in de state, genormaliseerde tijd (0..1)
    inVehicle: false, upper: 0, upperItem: 0, upperW: 1, upperPrev: 0, upperDur: 0.25, upperLease: Infinity,
    speed: 0, dir: 0, tier: 0, acc: 0, skip: 0,
    blend: { idle: 1, walk: 0, run: 0, sprint: 0 },
  };
}
export const stateName = (sm) => STATE_IDS[sm.s];

// Loopruimte (1D blend space op snelheid, m/s): idle, walk, run en sprint, samen 1, lineair tussen de ankers.
export const BLEND_ANCHORS = [0, 1.4, 4.5, 7.5];
export function speedBlend(speed, out) {
  const v = Math.max(0, fin(speed));
  out.idle = 0; out.walk = 0; out.run = 0; out.sprint = 0;
  const a = BLEND_ANCHORS;
  if (v <= a[1]) { const k = v / a[1]; out.idle = 1 - k; out.walk = k; }
  else if (v <= a[2]) { const k = (v - a[1]) / (a[2] - a[1]); out.walk = 1 - k; out.run = k; }
  else if (v <= a[3]) { const k = (v - a[2]) / (a[3] - a[2]); out.run = 1 - k; out.sprint = k; }
  else out.sprint = 1;
  return out;
}

// Eén stap. p = parameters van deze mens nu: { speed, dir, turn, grounded, vy, jump, water, climbing, seated, vehicle ('car'|'bike'|null),
// cutscene, knocked, emote }. Geeft true als de state wisselde. Afstandstrap sm.tier (0 dichtbij, 1 middel, 2 ver): ver telt de
// machine maar elke 4e aanroep (de tijd loopt door), zonder lagen; de beller zet de tier.
export function stepAnimState(sm, p, dt) {
  const step = clamp(fin(dt), 0, 0.25);
  if (sm.tier >= 2) { sm.acc += step; if (++sm.skip % 4) return false; }
  const d = sm.tier >= 2 ? sm.acc : step;
  sm.acc = 0;
  sm.speed = fin(p.speed); sm.dir = fin(p.dir);
  sm.t += d;
  const st = STATES[STATE_IDS[sm.s]];
  sm.nt = st.loop ? (st.dur ? (sm.t / st.dur) % 1 : sm.nt) : Math.min(1, sm.t / (st.dur || 1));
  sm.done = !st.loop && sm.t >= (st.dur || 1);
  if (sm.fade > 0) sm.k = Math.min(1, sm.k + d / sm.fade); else sm.k = 1;
  speedBlend(sm.speed, sm.blend);
  // het bovenlijf mengt met de eigen duur van de actie (UPPER_ACTIONS); een lease (requestUpper met lease) loopt af als de beller stopt
  sm.upperW = Math.min(1, sm.upperW + d / sm.upperDur);
  if (sm.upper && (sm.upperLease -= d) <= 0) switchUpper(sm, 0);
  const list = BY_FROM[sm.s];
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (!t.when(p, sm)) continue;
    sm.prev = sm.s; sm.s = t.to; sm.fade = t.fade; sm.k = t.fade > 0 ? 0 : 1;
    sm.t = 0; sm.nt = 0; sm.done = false;
    if (sm.upper && !upperAllowed(UPPER[sm.upper], STATE_IDS[sm.s])) switchUpper(sm, 0);   // past niet op de nieuwe toestand: weg met de eigen fadeOut
    if (t.to === IDX.drive || t.to === IDX.ride) sm.inVehicle = true;
    else if (t.to === IDX.exit || t.to === IDX.idle || t.to === IDX.knockdown || t.to === IDX.swim) sm.inVehicle = false;
    return true;
  }
  return false;
}

// Mag deze bovenlijfactie op deze toestand? (de lijst van de actie, anders de toestanden met layers.upper)
export function upperAllowed(name, stateName) {
  const a = UPPER_ACTIONS[name];
  if (!a) return name === 'none';
  if (a.bases) return a.bases.includes(stateName);
  return !!(STATES[stateName] && STATES[stateName].layers.upper);
}
function switchUpper(sm, i) {
  if (i === sm.upper) return;
  sm.upperPrev = sm.upper; sm.upper = i; sm.upperW = 0; sm.upperLease = Infinity;
  const a = UPPER_ACTIONS[UPPER[i || sm.upperPrev]];
  sm.upperDur = a ? Math.max(0.05, i ? a.fadeIn : a.fadeOut) : 0.25;
}
// Bovenlijflaag: carry, phone, talk, gesture, wave, drink, eat, aim of bag (of 'none'); mengt met de duur van de actie. Zonder controle op
// toestand of prioriteit (de ruwe schakelaar, voor tests en de netwerk-ontvanger); gameplay gebruikt requestUpper.
export function setUpperLayer(sm, name) {
  switchUpper(sm, Math.max(0, UPPER.indexOf(name)));
}
// Vraag een bovenlijfactie aan met de prioriteitsregel: geweigerd (false) als de toestand haar niet toelaat of als een actie met een
// hogere prio loopt; dezelfde actie vernieuwt alleen de lease. lease = seconden dat de aanvraag leeft zonder verversing (een beller die
// elk beeld aanvraagt geeft 0,15; zonder lease blijft de actie tot releaseUpper).
export function requestUpper(sm, name, lease = Infinity) {
  const i = UPPER.indexOf(name), a = UPPER_ACTIONS[name];
  if (i <= 0 || !a || !upperAllowed(name, STATE_IDS[sm.s])) return false;
  if (i === sm.upper) { sm.upperLease = lease; return true; }
  const cur = UPPER_ACTIONS[UPPER[sm.upper]];
  if (cur && cur.prio > a.prio) return false;
  switchUpper(sm, i);
  sm.upperLease = lease;
  return true;
}
export function releaseUpper(sm, name = null) {
  if (!sm.upper || (name && UPPER[sm.upper] !== name)) return false;
  switchUpper(sm, 0);
  return true;
}

// Gewichten van de lagen nu (out: { upper, upperPrev, breath, look, lips, blink }): upper = de huidige actie (sm.upper), upperPrev = de
// vorige die nog uitfaadt; 0 als de toestand de laag niet toestaat, ver weg (tier 2) alles 0.
export function layerWeights(sm, out) {
  const st = STATES[STATE_IDS[sm.s]], L = st.layers, far = sm.tier >= 2, sn = STATE_IDS[sm.s];
  out.upper = !far && sm.upper && upperAllowed(UPPER[sm.upper], sn) ? sm.upperW : 0;
  out.upperPrev = !far && sm.upperPrev && sm.upperW < 1 && upperAllowed(UPPER[sm.upperPrev], sn) ? 1 - sm.upperW : 0;
  out.breath = !far && L.breath ? 1 : 0;
  out.look = !far && sm.tier < 2 && L.look ? 1 : 0;
  out.lips = !far && sm.tier === 0 && L.lips ? 1 : 0;
  out.blink = !far && L.blink ? 1 : 0;
  return out;
}

// Welke IK als nabewerking: alleen dichtbij (tier 0) en zoals de state het vastlegt. Tijdens een wissel telt de nieuwe state.
export function ikFor(sm, out) {
  const ik = STATES[STATE_IDS[sm.s]].ik, near = sm.tier === 0;
  out.feet = near && !!ik.feet; out.feetMode = near && ik.feet ? (ik.feet === true ? 'ground' : ik.feet) : null;
  out.hands = near && ik.hands ? ik.hands : null;
  out.seat = near && !!ik.seat;
  return out;
}

// ---- netwerk ---------------------------------------------------------------------------------------
// Vier bytes: state-id, snelheid (0..12,75 m/s in stappen van 0,05), richting (-pi..pi in 256 stappen) en genormaliseerde tijd (0..1 in 256).
export function encodeAnimState(sm) {
  return [sm.s & 255, clamp(Math.round(fin(sm.speed) * 20), 0, 255), clamp(Math.round(((fin(sm.dir) + Math.PI) / (2 * Math.PI)) * 255), 0, 255), clamp(Math.round(fin(sm.nt) * 255), 0, 255)];
}
// Zet een ontvangen toestand op een lokale machine: een nieuwe state-id mengt met de duur van die overgang (of 0,2 s als er geen is),
// zodat een gast nooit een sprong ziet; de tijd springt alleen als hij meer dan een kwart cyclus afwijkt.
export function applyRemoteAnimState(sm, bytes) {
  if (!bytes || bytes.length < 4) return false;
  const s = bytes[0] < STATE_IDS.length ? bytes[0] : 0;
  sm.speed = bytes[1] / 20;
  sm.dir = (bytes[2] / 255) * 2 * Math.PI - Math.PI;
  const nt = bytes[3] / 255;
  speedBlend(sm.speed, sm.blend);
  if (s !== sm.s) {
    const tr = TRANSITIONS.find((t) => t.to === STATE_IDS[s] && (t.from === '*' || t.from === STATE_IDS[sm.s]));
    sm.prev = sm.s; sm.s = s; sm.fade = tr ? tr.fade : 0.2; sm.k = sm.fade > 0 ? 0 : 1; sm.t = 0;
  }
  const diff = Math.abs(nt - sm.nt);
  if (Math.min(diff, 1 - diff) > 0.25) sm.nt = nt;
  return true;
}

// Parameters die de speler zelf aanzet (#1310): bukken en E/F stilstaand (hand naar deur of ding, 0,9 s). Alleen de stijgende rand van E/F telt.
export function zetHandelingParams(qp, crouching, eDown, time, paused, pickupUntil = 0) {
  qp.crouch = !!crouching;
  if (eDown && !qp._eWas && !paused) qp._interactUntil = time + 0.9;
  qp._eWas = !!eDown;
  // een voorwerp dat net is opgeraapt (weapondrops.js zet p.pickupUntil) wint van 'open': de hand gaat naar de grond (pakken, 1,1 s)
  qp.interact = time < (pickupUntil || 0) ? 'pickup' : time < (qp._interactUntil || 0) ? 'open' : null;
}

// Bovenlijfactie over het netwerk (Samen spelen): één byte, het id uit UPPER (0 = geen). De zender zet hem in de ongebruikte
// stoelbyte van de speler te voet (net/codec.js, bit 0x80); een oudere ontvanger leest de stoel alleen bij een speler in een voertuig.
// Optioneel voorwerp (#1460): bij drink en eat de bits 4..6 van het id = welk voorwerp (propgrips.js ITEMS, 1..7; 0 = het voorwerp dat het zaad van
// de figuur kiest). Zonder voorwerp is de byte gelijk aan die van vroeger; een oudere ontvanger kent een id boven 9 niet en laat de actie vervallen.
export const UPPER_ITEM_ACTIONS = ['drink', 'eat'];
export const encodeUpper = (sm) => {
  if (!(sm.upper > 0 && sm.upper < UPPER.length)) return 0;
  return UPPER_ITEM_ACTIONS.includes(UPPER[sm.upper]) && sm.upperItem > 0 && sm.upperItem < 8 ? sm.upper | (sm.upperItem << 4) : sm.upper;
};
export const upperName = (id) => (id > 0 && id < 128 && (id & 15) > 0 && (id & 15) < UPPER.length && ((id >> 4) === 0 || UPPER_ITEM_ACTIONS.includes(UPPER[id & 15])) ? UPPER[id & 15] : null);
export const upperItemOf = (id) => ((id | 0) >> 4) & 7;
// Zet een ontvangen actie op een lokale machine (zonder de prioriteitsregel: de ander heeft haar al gekozen, wel met de
// toestandscontrole); een onbekend id (een nieuwere zender) of 0 laat de actie vervallen. De lease laat haar vanzelf aflopen als de
// pakketten wegvallen.
export function applyRemoteUpper(sm, id, lease = 0.6) {
  const name = upperName(id | 0);
  if (!name) return releaseUpper(sm);
  if (!upperAllowed(name, STATE_IDS[sm.s])) return false;
  const i = UPPER.indexOf(name);
  if (i !== sm.upper) switchUpper(sm, i);
  sm.upperItem = upperItemOf(id);
  sm.upperLease = lease;
  return true;
}

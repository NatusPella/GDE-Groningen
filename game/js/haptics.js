import { devWarn } from './devwarn.js';
// Haptiek van de controller (game feel, #985): pure profielen en regels, Node-safe, zonder DOM.
// gamepad.js leest de wereld elke frame in een kleine momentopname (`snap`), hapticFrame() zegt
// welke trilling er nu bij hoort (of null) en playHaptic() speelt hem af met veilige feature-detectie
// (dual-rumble, daarna hapticActuators, anders niets). Alles is lokaal per speler: er gaat niets over
// het netwerk. Uit bij 'Trillen' uit en bij 'Beweging beperken'; de sterkte-instelling schaalt alles.
// Geen allocaties per frame: hapticFrame hergebruikt een resultaatobject.

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// vaste profielen: [sterk (zware motor), zwak (lichte motor), duur in ms]; `k` (0..1) schaalt de klap
export const HAPTIC_EVENTS = {
  impact: (k) => [0.35 + 0.65 * k, 0.4 + 0.5 * k, 110 + 260 * k],
  hurt: (k) => [0.3 + 0.6 * k, 0.5 + 0.4 * k, 120 + 220 * k],
  land: (k) => [0.25 + 0.5 * k, 0.3 + 0.4 * k, 90 + 150 * k],
  shot: (k) => [0.15 + 0.35 * k, 0.5 + 0.3 * k, 55],
  melee: (k) => [0.4 + 0.4 * k, 0.3, 90],
  enter: () => [0.2, 0.45, 70],
  money: (k) => [0, 0.25 + 0.4 * k, 70 + 60 * k],
  pass: () => [0.35, 0.8, 260],
  fail: () => [0.8, 0.2, 380],
  bite: () => [0.6, 0.9, 200],
  beat: (k) => [0.25 + 0.2 * k, 0.05, 90],
  // golf 4, balsporten (balgevoel.js): een slag met racket, club of voet (kort, scherper naarmate hij beter is) en de bal op glas, paal of lat
  racket: (k) => [0.08 + 0.45 * k, 0.3 + 0.55 * k, 40 + 50 * k],
  glas: (k) => [0.25 + 0.35 * k, 0.1, 60],
};


// Wat is er aan: de schakelaar, de sterkte en de bewegingsreductie.
// Geeft de factor (0 = uit) waarmee elke magnitude wordt vermenigvuldigd.
export function hapticScale({ rumble = true, rumbleStrength = 1, reduceMotion = false } = {}) {
  if (!rumble || reduceMotion) return 0;
  const s = Number(rumbleStrength);
  return Number.isFinite(s) ? clamp(s, 0, 1.5) : 1;
}

export function eventProfile(name, k = 0.5, scale = 1, out = { strong: 0, weak: 0, ms: 0 }) {
  const f = HAPTIC_EVENTS[name];
  if (!f || !(scale > 0)) { out.strong = out.weak = out.ms = 0; return out; }
  const kk = clamp(Number.isFinite(k) ? k : 0.5, 0, 1);
  const p = f(kk);
  out.strong = clamp(p[0] * scale, 0, 1);
  out.weak = clamp(p[1] * scale, 0, 1);
  out.ms = Math.round(clamp(p[2], 20, 600));
  return out;
}

// --- wachtrij voor gebeurtenissen die geen wereldveld hebben (missie, beet) ---------------------
const queue = [];
export function hapticEvent(name, k = 0.5) {
  if (HAPTIC_EVENTS[name] && queue.length < 8) queue.push(name, k);
}
export function drainHapticEvents(cb) {
  while (queue.length) { const name = queue.shift(); const k = queue.shift(); cb(name, k); }
}

// --- doorlopende trilling per frame ------------------------------------------------------------
export function makeHapticState() {
  return { hp: null, speed: null, money: null, veh: false, camFov: 0, lastImpact: null, lastMelee: null, beatT: 0, accel: 0, out: { strong: 0, weak: 0, ms: 0, name: '', ev: false, cs: 0, cw: 0, cms: 0, cname: '', air: false } };
}

// snap: { hp, speed, kind ('car'|'bike'|'bus'|'train'|'heli'|'plane'|'boat'|''), ground, slip, money, wanted,
//         impact (world.lastImpact), melee (world.lastMeleeHit), kickFov, inVehicle, rotor (0..1, heli) }
// Geeft het (hergebruikte) uitvoerobject met name '' als er niets te voelen is. Twee lagen: de gebeurtenis (strong, weak, ms,
// name, ev=true) en de doorlopende bron (cs, cw, cms, cname); zonder gebeurtenis zijn strong/weak/ms/name de doorlopende bron.
// De mixer (driveRumble) zet beide lagen bij elkaar, glad en begrensd.
export function hapticFrame(st, snap, dt, scale) {
  const o = st.out;
  o.strong = o.weak = o.ms = 0; o.name = ''; o.ev = false; o.cs = o.cw = o.cms = 0; o.cname = ''; o.air = snap ? (snap.kind === 'heli' || snap.kind === 'plane') : false;
  if (!(scale > 0) || !snap) { st.hp = st.speed = st.money = null; return o; }
  const sp = Number.isFinite(snap.speed) ? snap.speed : null;
  // klap: de wereld meldt hem als lastImpact (botsing, landing, trein), eenmalig per object
  if (snap.impact && snap.impact !== st.lastImpact) {
    st.lastImpact = snap.impact;
    if (st.hp != null) pick(o, scale, snap.impact.landing ? 'land' : 'impact', clamp(snap.impact.strength || 0, 0, 1));
  }
  if (snap.melee && snap.melee !== st.lastMelee) { st.lastMelee = snap.melee; pick(o, scale, 'melee', 0.5); }
  // schade
  if (st.hp != null && snap.hp < st.hp - 1.5) pick(o, scale, 'hurt', clamp((st.hp - snap.hp) / 40, 0, 1));
  st.hp = snap.hp;
  // schot: de terugslag van de camera springt omhoog
  if (snap.kickFov > st.camFov + 0.05) pick(o, scale, 'shot', clamp(snap.kickFov / 1.5, 0, 1));
  st.camFov = snap.kickFov || 0;
  // geld binnen
  if (st.money != null && snap.money > st.money) pick(o, scale, 'money', clamp(Math.log10(1 + snap.money - st.money) / 3, 0, 1));
  st.money = snap.money;
  // in- of uitstappen
  const inV = !!snap.inVehicle;
  if (st.veh !== inV && st.hp != null && st.speed != null) pick(o, scale, 'enter', 0.5);
  st.veh = inV;
  // harde snelheidsverandering (frontale botsing zonder lastImpact)
  if (sp != null && st.speed != null && Math.abs(sp - st.speed) > 4.5) pick(o, scale, 'impact', clamp((Math.abs(sp - st.speed) - 4.5) / 12, 0, 1));
  // versnellen en remmen van bus en trein: een zachte, lage dreun
  if (sp != null && st.speed != null && dt > 0) {
    st.accel += (((sp - st.speed) / dt) - st.accel) * Math.min(1, dt * 6);
    if ((snap.kind === 'bus' || snap.kind === 'train') && Math.abs(st.accel) > 1.4) {
      const k = clamp((Math.abs(st.accel) - 1.4) / 4, 0, 1);
      cont(o, 0.15 + 0.25 * k, 0.05, 110, scale, 'ov');
    }
  } else st.accel = 0;
  st.speed = sp;
  if (sp != null) {
    const a = Math.abs(sp);
    // ruwe ondergrond: gras, grind, zand en sloot trillen zacht mee met de snelheid
    if ((snap.kind === 'car' || snap.kind === 'bus' || snap.kind === 'bike') && (snap.ground === 'gras' || snap.ground === 'grind' || snap.ground === 'zand' || snap.ground === 'ditch') && a > 2) {
      const k = clamp(a / 25, 0, 1);
      cont(o, 0.08 + 0.2 * k, 0.15 + 0.25 * k, 110, scale, 'ruw');
    }
    // heli en vliegtuig: een zachte, lage basistrilling die met de rotortoeren meegaat (weak ca. 0,05 tot 0,15); de
    // snelheid doet er niet toe, anders stapelt hij op turbulentie, schade en wapens (melding 29-11: 'trilt enorm')
    if (snap.kind === 'heli' || snap.kind === 'plane') {
      const r = snap.kind === 'heli' ? clamp(Number.isFinite(snap.rotor) ? snap.rotor : 1, 0, 1) : clamp(a / 60, 0.2, 1);
      cont(o, 0.02 + 0.03 * r, 0.05 + 0.1 * r, 110, scale, 'motor');
    }
    // driften: stapelt op met de slip
    if (snap.kind === 'car' && Math.abs(snap.slip || 0) > 0.25 && a > 8) {
      const k = clamp((Math.abs(snap.slip) - 0.25) / 0.6, 0, 1);
      cont(o, 0.1 + 0.2 * k, 0.25 + 0.4 * k, 110, scale, 'drift');
    }
  }
  // politie in de buurt: een hartslag per seconde, sneller bij meer sterren
  if (snap.wanted > 0 && dt > 0) {
    st.beatT -= dt;
    if (st.beatT <= 0) {
      const w = clamp(snap.wanted, 1, 5);
      st.beatT = 1.3 - w * 0.12;
      pick(o, scale, 'beat', (w - 1) / 4);
    }
  } else st.beatT = 0;
  if (!o.ev && o.cs + o.cw > 0) { o.strong = o.cs; o.weak = o.cw; o.ms = o.cms; o.name = o.cname; }
  return o;
}

const _tmp = { strong: 0, weak: 0, ms: 0 };
function pick(o, scale, name, k) {
  const p = eventProfile(name, k, scale, _tmp);
  if (p.strong + p.weak > o.strong + o.weak) { o.strong = p.strong; o.weak = p.weak; o.ms = p.ms; o.name = name; o.ev = true; }
}
// doorlopende bron: neemt het over als hij sterker is dan wat er al ligt (de hoogste wint, niet de som)
function cont(o, strong, weak, ms, scale, name) {
  const s = clamp(strong * scale, 0, 1), w = clamp(weak * scale, 0, 1);
  if (s + w > o.cs + o.cw) { o.cs = s; o.cw = w; o.cms = ms; o.cname = name; }
}

// --- afspelen met feature-detectie ---------------------------------------------------------------
export function canRumble(pad) {
  if (!pad) return false;
  const a = pad.vibrationActuator;
  if (a && typeof a.playEffect === 'function') return true;
  const h = pad.hapticActuators;
  return !!(h && h[0] && typeof h[0].pulse === 'function');
}

// Speelt een trilling af. Geeft true als er iets is gestuurd; nooit een fout naar buiten.
export function playHaptic(pad, strong, weak, ms) {
  if (!pad || !(strong > 0 || weak > 0)) return false;
  const s = clamp(strong, 0, 1), w = clamp(weak, 0, 1);
  try {
    const a = pad.vibrationActuator;
    if (a && typeof a.playEffect === 'function') {
      const p = a.playEffect(a.type || 'dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: s, weakMagnitude: w });
      if (p && p.catch) p.catch(() => {});
      return true;
    }
    const h = pad.hapticActuators && pad.hapticActuators[0];
    if (h && typeof h.pulse === 'function') {
      const p = h.pulse(Math.max(s, w), ms);
      if (p && p.catch) p.catch(() => {});
      return true;
    }
  } catch (e) { /* niet ondersteund */ }
  return false;
}

// --- de mixer: gladde, begrensde trilling voor de echte controller --------------------------------------------------
// Eén doorlopende laag (met attack en release) plus één gebeurtenis die wegzakt; de som is begrensd op RUMBLE_CAP en er
// start nooit meer dan één effect per RUMBLE_GAP_MS. Een effect duurt kort (RUMBLE_HOLD_MS) en loopt dus vanzelf af als
// de speler pauzeert of de bron stopt; stop() zet hem meteen uit. Pure code: io = { play(strong, weak, ms), stop() }.
export const RUMBLE_CAP = 0.6;
export const RUMBLE_GAP_MS = 100;
const RUMBLE_HOLD_MS = 160;
const AIR_REST = 0.6; // lucht (heli, vliegtuig): de basistrilling is standaard 'Zacht'
const ATTACK_S = 0.15, RELEASE_S = 0.08, STEP = 0.03;

export function makeRumbleDriver() {
  return { cs: 0, cw: 0, es: 0, ew: 0, evAt: 0, evEnd: 0, evMs: 0, lastAt: -1e9, sentS: 0, sentW: 0, playing: false, calls: 0 };
}
function evLevel(d, now) {
  return d.evEnd > now && d.evMs > 0 ? (d.evEnd - now) / d.evMs : 0;
}
// Meldt een gebeurtenis (sterkte 0..1 vóór de gebruikersschaal). Een nieuwe klap telt alleen als hij duidelijk sterker is
// dan wat er nog doorklinkt: een brandende heli of een regen van schade geeft geen aaneengeschakelde rammel.
export function rumbleEvent(d, strong, weak, ms, now) {
  if (!(ms > 0)) return false;
  const lvl = evLevel(d, now);
  if (lvl > 0 && Math.max(strong, weak) < Math.max(d.es, d.ew) * lvl + 0.1) return false;
  d.es = strong; d.ew = weak; d.evAt = now; d.evMs = ms; d.evEnd = now + ms;
  return true;
}
// o: de uitvoer van hapticFrame; scale: hapticScale (0 = uit, stop meteen). Geeft true als er een effect is gestart.
export function driveRumble(d, o, dt, now, scale, io) {
  if (!(scale > 0)) { stopRumble(d, io); return false; }
  const air = o && o.air ? AIR_REST : 1;
  const ts = o ? o.cs * air : 0, tw = o ? o.cw * air : 0;
  const step = Math.min(0.1, Math.max(0, dt));
  d.cs += (ts - d.cs) * (1 - Math.exp(-step / (ts > d.cs ? ATTACK_S : RELEASE_S)));
  d.cw += (tw - d.cw) * (1 - Math.exp(-step / (tw > d.cw ? ATTACK_S : RELEASE_S)));
  if (o && o.ev) rumbleEvent(d, o.strong, o.weak, o.ms, now);
  const lvl = evLevel(d, now);
  const s = Math.min(RUMBLE_CAP, d.cs + d.es * lvl) * scale, w = Math.min(RUMBLE_CAP, d.cw + d.ew * lvl) * scale;
  const S = clamp(s, 0, 1), W = clamp(w, 0, 1);
  if (S < 0.01 && W < 0.01) { if (d.playing) stopRumble(d, io); return false; }
  if (now - d.lastAt < RUMBLE_GAP_MS) return false;
  const running = d.playing && now - d.lastAt < RUMBLE_HOLD_MS - 45;
  if (running && Math.abs(S - d.sentS) < STEP && Math.abs(W - d.sentW) < STEP) return false;
  d.lastAt = now; d.sentS = S; d.sentW = W; d.playing = true; d.calls++;
  io.play(S, W, RUMBLE_HOLD_MS);
  return true;
}
// Meteen uit en alles vergeten: bij pauze, cutscene, uitstappen, verlies van focus en Trillen uit.
export function stopRumble(d, io) {
  const was = d.playing;
  d.cs = d.cw = d.es = d.ew = 0; d.evEnd = 0; d.sentS = d.sentW = 0; d.playing = false;
  if (was && io && io.stop) io.stop();
}
// Stopt een lopend effect (reset, anders een nul-effect); nooit een fout naar buiten.
export function stopHaptic(pad) {
  if (!pad) return false;
  try {
    const a = pad.vibrationActuator;
    if (a && typeof a.reset === 'function') { const p = a.reset(); if (p && p.catch) p.catch(() => {}); return true; }
    if (a && typeof a.playEffect === 'function') {
      const p = a.playEffect(a.type || 'dual-rumble', { startDelay: 0, duration: 1, strongMagnitude: 0, weakMagnitude: 0 });
      if (p && p.catch) p.catch(() => {});
      return true;
    }
  } catch (e) { /* niet ondersteund */ devWarn('haptics', e); }
  return false;
}

// --- telefoon (navigator.vibrate) ----------------------------------------------------------------
// Een telefoon heeft één motor en geen sterkte: de duur is de sterkte. Knoptikjes zijn kort (8 ms), gebeurtenissen
// gebruiken hun profiel als duur (begrensd) met een tweede pols bij 'pass' en 'fail'. Uit bij Trillen uit en bij
// Beweging beperken (dezelfde hapticScale als de controller). Geeft ms of een patroon, of 0 als er niets te voelen is.
export const PHONE_TICK_MS = 8;
export function phoneVibration(name, k = 0.5, scale = 1) {
  if (!(scale > 0)) return 0;
  if (name === 'tick') return Math.round(clamp(PHONE_TICK_MS * scale, 4, 14));
  const p = eventProfile(name, k, scale, { strong: 0, weak: 0, ms: 0 });
  if (!(p.strong + p.weak > 0)) return 0;
  const ms = Math.round(clamp(p.ms * 0.6, 20, 260));
  if (name === 'pass') return [ms, 60, ms];
  if (name === 'fail') return [ms, 40, ms, 40, ms];
  return ms;
}
// Speelt af met feature-detectie (iOS-Safari en desktop hebben geen vibrate); nooit een fout naar buiten.
export function playPhoneVibration(pattern, nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!pattern || !nav || typeof nav.vibrate !== 'function') return false;
  if (nav.userActivation && nav.userActivation.hasBeenActive === false) return false; // voor het eerste tikje weigert Chromium en logt het een consolefout (testbank rijden4, gast)
  try { return !!nav.vibrate(pattern); } catch (e) { return false; }
}

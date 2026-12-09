// Zitten op stoelen, banken en bankjes (#1400). Pure regels, zonder three.js en zonder DOM, zodat een test ze met nepwerelden kan draaien.
//
// Een zitplek: { id, kind, x, y, angle, h, ... }: de plek van de heupen (x, y), de kijkrichting van wie zit (angle, zoals een lichaam:
// (cos, sin) in de wereld), de hoogte van de zitting boven de grond (h, m) en wie hem bezet houdt. Waar ze vandaan komen:
//   buiten    cityprops.js meldt per cel de bankjes (twee zitplekken per bank) en de terrasstoelen aan (registerOutdoorSeats);
//             de bankjes van de kaart (streetfurniture3d.js) en de meubels binnen (interiorseats.js) komen via een aanbieder
//             (registerSeatProvider) die alleen op het moment van kijken vraagt wat er dichtbij is: geen extra draw calls, geen kopie.
//   binnen    de ankers van de interieurs (interioractivity.js anchorsOf: stoel, kruk, bank, kerkbank): dezelfde zitplekken waar de
//             mensen van het pand op zitten, met dezelfde bezetting (stage.taken). Geen recept wordt aangepast.
//
// Bezetting: één bezetter per zitplek. Een lichaam dat zit heeft b.zit ({ id, kind, x, y, angle, h, seat, beat }) en b.sofaSeat (de hoogte,
// dezelfde sleutel die scene3d.js al voor de bank in de flat gebruikt: de zit-houding en de zithoogte). Een lichaam uit een snapshot heeft
// alleen b.zit = { h, remote: true } en b.sofaSeat. Een plek is bezet als zijn bezetter hem vasthoudt (seat.holder) OF als een ander lichaam
// dat zit binnen 0,5 m van de plek staat: dat tweede is hoe een gast ziet dat een plek bezet is zonder de tabel van de gastheer, en het
// ruimt zichzelf op als iemand wegvalt (zijn lichaam verdwijnt, dan zit er niemand meer).
// Samen spelen: de gastheer beslist (de zitplekken bij zijn wereld, één verzoek tegelijk), maar dat is geen hostprivilege: een gast zit
// precies zo als de host; zie figureSit en stepSit, en coopnet.js (event 'zit', veld `sit` in het spelerrecord van het snapshot).
import { playerBusy, BUSY_ALL } from './busy.js';
import { hoofdspeler } from './players.js'; // het eigen lichaam via de leesbare ingang (#500)
import { seatFree, zitterLive, zetZitKlok } from './terraceseats.js';
import { devWarn } from './devwarn.js';

export const SIT_REACH = 1.7;        // m: zo dichtbij moet je staan om te kunnen zitten (de gastheer rekent voor een gast met een beetje speling)
export const SIT_GUEST_SLACK = 0.6;  // m: extra afstand voor een gast, voor de vertraging van zijn positie
export const SIT_MOVE = 0.35;        // de stick of toetsen: harder dan dit en je staat op
export const SIT_HEAL_PER_S = 1.0;   // gezondheid per seconde in rust
export const SIT_HEAL_MAX = 50;      // S1 (#1475): een bankje in de stad lapt je op tot de helft; heel worden doe je thuis op de bank (furniture.js), met eten of in de garage
export const SIT_HURT_BLOCK_S = 8;   // zo kort geleden pijn gehad: dan zit je niet (net uit een gevecht)
export const SIT_BEAT_S = 3;         // zie terraceseats.js ZIT_LEVEND_S
export const SIT_WARP = 20;          // T: de klok loopt zo veel keer zo snel (alleen alleen, nooit in Samen spelen: tijd is van iedereen)
export const SIT_AWAY = 2.5;         // m: verder dan dit van zijn plek is hij verplaatst door iets anders (laden, teleport): dan staat hij daar op
export const MAX_SPAN = 6;           // m: de halve lengte van de langste zitplek (een lange kerkbank), voor het zoeken in de buurt
export const SEAT_TAKEN_R = 0.5;     // m: iemand die zit binnen deze afstand houdt de plek bezet

export const SEAT_H = { bench: 0.46, terrace: 0.46, chair: 0.46, stool: 0.68, sofa: 0.44, pew: 0.45 };
export const SEAT_NAMES = { bench: 'het bankje', terrace: 'de terrasstoel', chair: 'de stoel', stool: 'de barkruk', sofa: 'de bank', pew: 'de kerkbank' };
export const SIT_LABEL = 'Gaan zitten', STAND_LABEL = 'Opstaan';
export const SIT_SUB = { bench: 'Even uitrusten op het bankje', terrace: 'Even uitrusten op het terras', chair: 'Even uitrusten op de stoel', stool: 'Even op de barkruk', sofa: 'Even uitrusten op de bank', pew: 'Even rustig zitten in de kerkbank' };
export const STAND_SUB = 'Loop gewoon weg, of druk op {E}';
export const WARP_SUB = '{T}: de tijd laten verstrijken';
export const SIT_TEXT = {
  geen: 'Hier is geen vrije zitplek.',
  bezet: 'Deze plek is al bezet.',
  rust: 'Even rust. Je gezondheid herstelt langzaam, tot de helft.',
  druk: 'Eerst de politie kwijt, dan pas zitten.',
};

// ---------------------------------------------------------------- het register van de zitplekken buiten

const cells = new Map();   // celsleutel -> lijst zitplekken (cityprops.js)
const providers = [];      // (x, y, r, ctx) => zitplekken: de bankjes van de kaart en de interieurs

export function registerOutdoorSeats(key, list) { if (list && list.length) cells.set(key, list); else cells.delete(key); }
export function unregisterOutdoorSeats(key) { cells.delete(key); }
export function clearOutdoorSeats() { cells.clear(); }
export function outdoorSeatCount() { let n = 0; for (const l of cells.values()) n += l.length; return n; }
export function registerSeatProvider(fn) { if (typeof fn === 'function' && !providers.includes(fn)) providers.push(fn); }
export function clearSeatProviders() { providers.length = 0; }

// Alle zitplekken binnen r (m) van (x, y).
export function seatsNear(x, y, r, ctx = null) {
  const out = [], r2 = r * r;
  for (const list of cells.values()) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i], dx = s.x - x, dy = s.y - y;
      if (dx * dx + dy * dy <= r2) out.push(s);
    }
  }
  for (const fn of providers) { try { const l = fn(x, y, r, ctx); if (l) for (const s of l) out.push(s); } catch (e) { devWarn('sitspots.aanbieder', e); /* een aanbieder die faalt laat de rest staan */ } }
  return out;
}

// Een bankje met zijn plek op de wereld (x, y) en voorkant `face` (de kijkrichting van wie erop zit; breedte langs face + 90 graden)
// wordt twee zitplekken van 0,42 m naast het midden. `key` maakt de id stabiel; `broken` vraagt of het bankje stuk is.
export function benchSeats(x, y, face, key = '', broken = null) {
  const c = Math.cos(face), s = Math.sin(face), ax = -s, ay = c; // de breedte-as
  const out = [];
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1, px = x + ax * 0.42 * side + c * 0.04, py = y + ay * 0.42 * side + s * 0.04;
    out.push({ id: `b:${key || Math.round(x * 10) + ':' + Math.round(y * 10)}:${i}`, kind: 'bench', x: px, y: py, angle: face, h: SEAT_H.bench, broken, by: null });
  }
  return out;
}

// Een terrasstoel (cityprops.js slot): de bezetting loopt via de slot zelf, zodat wandelaars en scènefiguren hem als bezet zien.
export function terraceSeat(slot, broken = null) {
  return { id: 't:' + (slot.propKey || Math.round(slot.x * 10) + ':' + Math.round(slot.y * 10)), kind: 'terrace', x: slot.x, y: slot.y, angle: slot.angle || 0, h: SEAT_H.terrace, broken, slot,
    holder: () => (zitterLive(slot) ? slot.zitter : null), taken: () => !seatFree(slot, null) && !zitterLive(slot) };
}

// De zitplekken van één cel van cityprops.js (items met prop.kind 'bench' en de slots van kind 'terrace').
export function seatsOfCell(items, slots, broken = null, keyOf = null) {
  const out = [];
  for (const it of items || []) {
    const p = it && it.prop;
    if (!p || p.kind !== 'bench' || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.face)) continue;
    const key = keyOf ? keyOf('bench', p.x, p.y) : '';
    out.push(...benchSeats(p.x, p.y, p.face, key, broken && key ? () => broken(key) : null));
  }
  for (const s of slots || []) {
    if (!s || s.kind !== 'terrace' || !Number.isFinite(s.x) || !Number.isFinite(s.y)) continue;
    out.push(terraceSeat(s, broken && s.propKey ? () => broken(s.propKey) : null));
  }
  return out;
}

// ---------------------------------------------------------------- bezetting

export const isSitting = (b) => !!b && (!!b.zit || b.sofaSeat != null);

// Alle lichamen die een plek kunnen bezetten: het eigen lichaam, de metgezel en de figuren van Samen spelen.
export function bodiesOf(w, hoofd = null) {
  const out = [];
  const add = (b) => { if (b && !out.includes(b)) out.push(b); };
  add(hoofd || hoofdspeler(w));
  add(w.companion);
  if (w.coopFigures) for (const k of Object.keys(w.coopFigures)) add(w.coopFigures[k]);
  return out;
}

export function anyBodySittingAt(w, x, y, except = null, hoofd = null) {
  for (const b of bodiesOf(w, hoofd)) {
    if (b === except || !isSitting(b)) continue;
    if (Math.hypot(b.x - x, b.y - y) < SEAT_TAKEN_R) return true;
  }
  return false;
}

// Is deze plek bezet voor `who` (het lichaam dat wil zitten)?
export function seatBusy(w, seat, who = null, hoofd = null) {
  if (!seat) return true;
  const h = seat.holder ? seat.holder() : seat.by && seat.by.zit && seat.by.zit.seat === seat ? seat.by : null;
  if (h && h !== who && bodiesOf(w, hoofd).includes(h)) return true; // een bezetter die er niet meer is (een weggevallen gast) houdt niets vast
  if (seat.taken && seat.taken(w)) return true;
  return anyBodySittingAt(w, seat.x, seat.y, who, hoofd);
}

// ---------------------------------------------------------------- mag je zitten?

// Een missie die rustig loopt (een stap waarin je alleen ergens heen loopt, zonder klok, achtervolging of bewaking) belet het zitten niet:
// anders kon je het hele begin van het verhaal niet even gaan zitten. sitplay.js legt de vraag aan missions.js; zonder koppeling geldt elke missie.
let missionCalm = () => false;
export function setMissionCalm(fn) { missionCalm = typeof fn === 'function' ? fn : () => false; }
const BUSY_NO_MISSION = BUSY_ALL.filter((r) => r !== 'missionPhase' && r !== 'mission');

// Waarom dit lichaam nu niet kan zitten (een korte sleutel), of null. Dezelfde regels voor de speler en voor een gast.
export function sitBlock(w, b, o = {}) {
  if (!w || !b) return 'geen';
  if (w.paused || w.uiPaused) return 'pauze';
  if (w.pigeonMode || w.heliRun || w.balloonRide || w.cinematicHidePlayers || w.cameraOverride) return 'bezig';
  if (b.inVehicle || b.inVeh || b.coopVoertuig || b.coopBestuurt || b.coopWedstrijd) return 'voertuig';
  if (b.swimming || b.water || b.wade > 0.3 || b.vault || b.climb || b.perch) return 'water';
  if (b.dead || b.state === 'dead' || (o.health != null && o.health <= 0) || b.coopDown || b.ragdoll) return 'neer';
  if ((b.z || 0) > 0.25) return 'lucht';
  if ((w.wanted || 0) > 0) return 'druk';
  if (w.time != null && w.sitHurtAt != null && w.time - w.sitHurtAt < SIT_HURT_BLOCK_S && b === (o.hoofd || hoofdspeler(w))) return 'pijn';
  if (o.gast) { if (w.coopHold || b.wacht) return 'bezig'; }
  else { const busy = playerBusy(w, w.mission && w.mission.phase === 'active' && missionCalm(w) ? BUSY_NO_MISSION : BUSY_ALL); if (busy.busy) return busy.why; }
  return null;
}

// Een lange zitplek (een kerkbank, een bank, span = de halve lengte minus een rand, langs de as (ax, ay)): je zit op het punt dat het dichtst bij
// je ligt, niet in het midden. De afgeleide plek erft alles van het origineel (bezetting, vrijgeven) behalve de aanloop (die hoort bij het midden).
function pointOn(s, b) {
  if (!(s.span > 0)) return s;
  const t = Math.max(-s.span, Math.min(s.span, (b.x - s.x) * s.ax + (b.y - s.y) * s.ay));
  if (Math.abs(t) < 1e-6) return s;
  const d = Object.create(s);
  d.x = s.x + s.ax * t; d.y = s.y + s.ay * t; d.ap = null;
  return d;
}

// De dichtstbijzijnde vrije, hele zitplek binnen bereik, of null. `ctx` gaat naar de aanbieders (de wereld, het lichaam).
export function nearestFreeSeat(w, b, reach = SIT_REACH, o = {}) {
  let best = null, bd = reach * reach;
  for (const s0 of seatsNear(b.x, b.y, reach + MAX_SPAN + 0.2, { w, b })) {
    const s = pointOn(s0, b), dx = s.x - b.x, dy = s.y - b.y, d2 = dx * dx + dy * dy;
    if (d2 > bd || (s.broken && s.broken())) continue;
    if (seatBusy(w, s, b, o.hoofd)) continue;
    bd = d2; best = s;
  }
  return best;
}

// Ook als er niets vrij is: is er een bezette plek dichtbij (voor een melding)?
export function nearestSeatAny(w, b, reach = SIT_REACH) {
  let best = null, bd = reach * reach;
  for (const s0 of seatsNear(b.x, b.y, reach + MAX_SPAN + 0.2, { w, b })) {
    const s = pointOn(s0, b), dx = s.x - b.x, dy = s.y - b.y, d2 = dx * dx + dy * dy;
    if (d2 > bd || (s.broken && s.broken())) continue;
    bd = d2; best = s;
  }
  return best;
}

// ---------------------------------------------------------------- gaan zitten en opstaan

export function startSit(w, b, seat) {
  const now = Number(w.time) || 0;
  b.zit = { id: seat.id, kind: seat.kind, x: seat.x, y: seat.y, angle: seat.angle, h: seat.h, beat: now, t0: now, hp: null, rested: false };
  // de plek en zijn slot zijn geen gegevens (levende objecten met een scènefiguur eraan): niet opsommen, dus nooit mee in een kopie of bericht
  Object.defineProperty(b.zit, 'seat', { value: seat, writable: true, enumerable: false });
  Object.defineProperty(b.zit, 'slot', { value: seat.slot || null, writable: true, enumerable: false });
  b.sofaSeat = seat.h;
  b.x = seat.x; b.y = seat.y; b.vx = 0; b.vy = 0; b.angle = seat.angle;
  if ('crouching' in b) b.crouching = false;
  seat.by = b;
  if (seat.slot) seat.slot.zitter = b;
  if (seat.claim) seat.claim(b);
  zetZitKlok(now);
  return b.zit;
}

// De plek waar je terechtkomt als je opstaat: eerst een door de plek zelf vastgelegde (binnen: de aanloop van het anker), dan voor
// je neus, dan opzij en achter. isFree(x, y) is de botsing van de wereld. Niets vrij: op de zitplek zelf (de botsing duwt je daarna uit).
export function standSpot(seat, isFree) {
  const c = Math.cos(seat.angle), s = Math.sin(seat.angle);
  const cands = [];
  if (seat.ap) cands.push(seat.ap);
  for (const [f, l] of [[1.0, 0], [0.9, 0.7], [0.9, -0.7], [0, 1.0], [0, -1.0], [1.6, 0], [-1.0, 0], [0.6, 1.4], [0.6, -1.4]]) {
    cands.push({ x: seat.x + c * f - s * l, y: seat.y + s * f + c * l });
  }
  for (const q of cands) if (Number.isFinite(q.x) && Number.isFinite(q.y) && (q === seat.ap ? true : (seat.free || isFree)(q.x, q.y))) return { x: q.x, y: q.y };
  return { x: seat.x, y: seat.y };
}

// keepPos: laat het lichaam waar het is (iets anders verplaatste hem: laden, een teleport, een respawn)
export function stopSit(w, b, isFree = () => true, keepPos = false) {
  const z = b && b.zit;
  if (!z) return null;
  const seat = z.seat;
  if (seat) {
    if (!keepPos) { const spot = standSpot(seat, isFree); b.x = spot.x; b.y = spot.y; }
    if (seat.release) seat.release(b);
    if (seat.by === b) seat.by = null;
  }
  if (z.slot && z.slot.zitter === b) z.slot.zitter = null;
  b.zit = null; b.sofaSeat = null; b.vx = 0; b.vy = 0;
  return seat ? { x: b.x, y: b.y } : null;
}

// Elke stap dat een lichaam zit. mv = { ax, ay (de beweging), jump, stand (E), health (de gezondheid nu, of null), wasHeld }; o = { isFree, heal(n), say(tekst) }.
// Geeft true zolang hij blijft zitten. Een lichaam uit een snapshot (z.remote) wordt hier niet gestapt.
export function stepSit(w, b, dt, mv, o = {}) {
  const z = b && b.zit;
  if (!z || z.remote) return false;
  const now = Number(w.time) || 0;
  z.beat = now; zetZitKlok(now);
  // iets anders zette hem ergens neer (laden, een teleport, een respawn): dan staat hij daar op, niet teruggetrokken naar de plek
  if (Math.hypot(b.x - z.x, b.y - z.y) > SIT_AWAY) { stopSit(w, b, o.isFree, true); return false; }
  const hp = Number.isFinite(mv.health) ? mv.health : null;
  const hurt = hp != null && z.hp != null && hp < z.hp - 0.5;
  if (hp != null) z.hp = hp;
  const block = sitBlock(w, b, { health: hp, gast: !!o.gast, hoofd: o.hoofd });
  const moved = Math.hypot(mv.ax || 0, mv.ay || 0) > SIT_MOVE;
  if (mv.stand || moved || mv.jump || hurt || (block && block !== 'pauze' && block !== 'pijn')) {
    if (hurt) w.sitHurtAt = now;
    stopSit(w, b, o.isFree);
    return false;
  }
  // je zit vast op de plek (een val of duw verplaatst je niet)
  b.x = z.x; b.y = z.y; b.vx = 0; b.vy = 0; b.angle = z.angle; b.sofaSeat = z.h;
  if (!(w.paused || w.uiPaused) && hp != null && hp < SIT_HEAL_MAX && o.heal) {
    if (!z.rested) { z.rested = true; if (o.say) o.say(SIT_TEXT.rust); }
    o.heal(Math.min(SIT_HEAL_PER_S * dt, SIT_HEAL_MAX - hp));
  }
  return true;
}

// Voor het bijhouden van "net pijn gehad": elke tik met de gezondheid van het eigen lichaam.
export function trackHurt(w, health) {
  if (!Number.isFinite(health)) return;
  if (w.sitHp != null && health < w.sitHp - 0.5) w.sitHurtAt = Number(w.time) || 0;
  w.sitHp = health;
}

// ---------------------------------------------------------------- Samen spelen: de gastheer en de gast

// Een gast vraagt (E) om te gaan zitten ('zit') of op te staan ('op'). De gastheer beslist met zijn eigen register en bezetting, één
// verzoek tegelijk, zodat twee gasten nooit dezelfde plek krijgen. Geen hostprivilege: de host zit precies zo (sitplay.js).
// o: { isFree, meld(tekst) }. Geeft true als er iets veranderde.
export function figureSit(w, fig, op, o = {}) {
  if (!fig) return false;
  const meld = (t) => { if (o.meld) o.meld(t); };
  if (op === 'op') { if (!fig.zit) return false; stopSit(w, fig, o.isFree); return true; }
  if (fig.zit) return false;
  const block = sitBlock(w, fig, { gast: true });
  if (block) { if (block === 'druk') meld(SIT_TEXT.druk); return false; }
  const seat = nearestFreeSeat(w, fig, SIT_REACH + SIT_GUEST_SLACK);
  if (!seat) { meld(nearestSeatAny(w, fig, SIT_REACH + SIT_GUEST_SLACK) ? SIT_TEXT.bezet : SIT_TEXT.geen); return false; }
  startSit(w, fig, seat);
  return true;
}

// De snapshot (net/codec.js, record van een speler): `sit` en de zithoogte (m); alleen te voet.
export function sitRecord(b) {
  const z = b && b.zit;
  return z && !b.inVehicle && !b.inVeh ? { sit: true, sitH: z.h } : { sit: false, sitH: 0 };
}
// Een ontvangen record op een lichaam: de zit-houding (en alleen dat; de plek zelf is al de plek van het snapshot).
export function applySitRecord(b, p) {
  if (!b) return;
  if (p && p.sit && !p.inVeh) {
    const h = Number.isFinite(p.sitH) && p.sitH > 0 ? p.sitH : SEAT_H.bench;
    if (!b.zit || !b.zit.remote) b.zit = { remote: true, h };
    else b.zit.h = h;
    b.sofaSeat = h;
  } else if (b.zit && b.zit.remote) { b.zit = null; b.sofaSeat = null; }
}
// T versnelt de klok alleen alleen: tijd is van iedereen in Samen spelen (geen hostrecht en ook geen gastrecht).
export const warpAllowed = (w) => !(w && (w.coopNet || w.coopRole));
export const sitCm = (h) => Math.max(1, Math.min(255, Math.round((Number(h) || SEAT_H.bench) * 100)));

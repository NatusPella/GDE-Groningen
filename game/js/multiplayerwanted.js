// Samen spelen (G45, #1498, #1500): the wanted rules a guest has in his own game, like the opener has in his.
// The wanted level of a guest lives at the host (coopgezocht.js, world.coopWanted[slot]); the guest asks and the host decides.
//  - New clothes (shops.js shakeWanted) take stars off: the guest sends { k: 'vermom', s }; the host takes them off with the
//    opener's rules: only with stars, not while the police sees him, at most once per OUTFIT_COOLDOWN_S per player.
//  - A new paint job at a garage (Spuit & Klaar) clears the stars: the guest, driving and standing still in the bay of a garage,
//    presses R and sends { k: 'overspuit', geld }; the host checks the bay, the police and the cooldown, paints the vehicle in the world
//    (everyone sees the colour) and answers { k: 'overspoten', ok, prijs }. Only then does the guest pay, from his own money.
//    A vehicle of someone else (the opener's own car, a mission car, another guest's car) is not repainted.
//  - Police pressure (G38): below a reputation of 40 the police watch closer (up to x1.5). The reputation stays on the guest's device;
//    only this factor goes to the host ({ k: 'politiedruk', f }), and his offences (crime.js gastMisdaad) count with it.
// Old players: an old host ignores the messages (nothing happens, as before); an old guest sends no factor (1).
// Pure rules without three.js; tested in scripts/multiplayerwanted_test.mjs.
import { wantedVan, zetWantedVan } from './coopgezocht.js';
import { lichaamVan } from './coopbestuur.js';
import { paintCost, betaal } from './economy.js';
import { WANTED_CLEAR_COOLDOWN } from './heatcooldown.js';
import { HEAT_MAX } from './reputation.js';
import { euro as geldEuro } from './geldtekst.js';

export const OUTFIT_COOLDOWN_S = 60;                 // shops.js OUTFIT_WANTED_COOLDOWN
export const PAINT_COOLDOWN_S = WANTED_CLEAR_COOLDOWN; // the spray booth of the opener (heatcooldown.js)
export const PRESSURE_RESEND_S = 5;                   // the guest repeats his factor this often (a host that joined later gets it too)
const STILL = 1.5;                                    // m/s: garages.js tryGarageInteract

export const WANTED_GUEST_TEXT = {
  outfit: (n) => (n > 0 ? `Andere kleren: de politie zoekt je nog met ${n} ${n === 1 ? 'ster' : 'sterren'}.` : 'Andere kleren: de politie herkent je niet meer.'),
  paint: (euro) => `Nieuwe lak voor ${geldEuro(euro)}: de politie is je kwijt.`,
  seen: 'De politie kijkt mee: eerst uit het zicht.',
  wait: (s) => `De spuitcabine is nog ${Math.max(1, Math.ceil(s))} s afgekoeld.`,
  none: 'Je wordt niet gezocht: overspuiten is nu niet nodig.',
  money: (euro) => `Te weinig geld: de lak kost ${geldEuro(euro)}.`,
  notHere: 'Rij de werkplaats van een garage in en sta stil.',
  notYours: 'Deze wagen is van een ander: die spuit je niet over.',
  driver: 'Alleen wie rijdt, laat de wagen overspuiten.',
};

const now = (world) => (Number.isFinite(world && world.time) ? world.time : 0);
const clocks = (world, slot) => {
  const all = world.coopDisguiseAt || (world.coopDisguiseAt = {});
  return all[slot] || (all[slot] = { outfit: -Infinity, paint: -Infinity });
};
// A new level for a guest, quietly (the answer says what it cost, not also "je bent de politie kwijt"); his own cool-down clock
// (coopgezocht.js politieMetDoelwit) starts again with the new level.
function setLevel(world, slot, n) {
  const na = zetWantedVan(world, slot, n, true);
  if (world.coopKoelKlok) world.coopKoelKlok[slot] = 0;
  return na;
}

// ---------------------------------------------------------------- the host
// New clothes of a guest. sees(world, slot): does the police see him (crime.js policeSees). -> { ok, reason?, level }
export function hostOutfitShake(world, slot, stars, sees) {
  const level = wantedVan(world, slot);
  if (!(slot >= 1) || level <= 0) return { ok: false, reason: 'none', level };
  if (sees && sees(world, slot)) return { ok: false, reason: 'seen', level };
  const c = clocks(world, slot), t = now(world);
  if (t - c.outfit < OUTFIT_COOLDOWN_S) return { ok: false, reason: 'wait', level, rest: OUTFIT_COOLDOWN_S - (t - c.outfit) };
  c.outfit = t;
  const off = Math.max(1, Math.min(5, stars | 0));
  return { ok: true, level: setLevel(world, slot, level - off) };
}

// Is this vehicle someone else's? The opener's own car or the Escapade, a car the mission lent, or the delivered car of another guest.
export const paintableForGuest = (v, slot) => !!v && !v.isHeroCar && !v.playerOwned && !v.missionCar && !v.isPolice && (!v.coopBezit || v.coopBezit.slot === slot);

// garages.js gives the bay and the spray booth (it knows the garages and imports the paints); crime.js the police.
const paintHooks = {};
export function setPaintHooks(h) { Object.assign(paintHooks, h || {}); }

// The colour a guest asked for (#1560), only when it is one of the paint shop (shops.js PAINTS, no collected paints) and not the current one; else the next one.
export function pickPaintColor(paints, current, wanted) {
  const list = (paints || []).filter((p) => p && !p.reward && typeof p.color === 'string');
  const w = typeof wanted === 'string' ? wanted.toLowerCase() : '';
  const hit = w && list.find((p) => p.color.toLowerCase() === w && p.color.toLowerCase() !== String(current || '').toLowerCase());
  return hit ? hit.color : nextPaintColor(paints, current);
}

// The next colour of the paint shop (shops.js PAINTS, without the colours you only find by collecting), never the current one.
export function nextPaintColor(paints, current) {
  const list = (paints || []).filter((p) => p && !p.reward && typeof p.color === 'string');
  if (!list.length) return null;
  const cur = String(current || '').toLowerCase();
  const i = list.findIndex((p) => p.color.toLowerCase() === cur);
  return list[(i + 1) % list.length].color;
}

// A paint job for a guest. body: { geld, kleur? } (his own money, to check the price; the colour he picked, checked against the paint shop list by hooks.repaint, none = the next one). hooks: { sees(world, slot), inBay(v), repaint(world, v) },
// by default the ones garages.js set. -> { ok, reason?, price?, rest? }
export function hostPaint(world, slot, body, hooks = paintHooks) {
  const l = lichaamVan(world, slot), v = l && l.inVeh && typeof l.inVeh === 'object' ? l.inVeh : null;
  if (!v) return { ok: false, reason: 'notHere' };
  if (v.coopBestuurder !== slot) return { ok: false, reason: 'driver' };
  if (Math.abs(v.speed || 0) > STILL || !(hooks.inBay && hooks.inBay(v))) return { ok: false, reason: 'notHere' };
  const level = wantedVan(world, slot); // #1560: ook zonder sterren mag een gast zijn wagen overspuiten (prijs: het basisbedrag, zoals bij wie het spel opende)
  if (!paintableForGuest(v, slot)) return { ok: false, reason: 'notYours' };
  if (hooks.sees && hooks.sees(world, slot)) return { ok: false, reason: 'seen' };
  const c = clocks(world, slot), t = now(world);
  if (t - c.paint < PAINT_COOLDOWN_S) return { ok: false, reason: 'wait', rest: PAINT_COOLDOWN_S - (t - c.paint) };
  const price = paintCost(level), money = Number(body && body.geld);
  if (!(money >= price)) return { ok: false, reason: 'money', price };
  if (hooks.repaint) hooks.repaint(world, v, body && typeof body.kleur === 'string' ? body.kleur : null);
  c.paint = t;
  setLevel(world, slot, 0);
  return { ok: true, price };
}

// The text the guest sees for an answer of hostPaint (or of hostOutfitShake when it is worth saying).
export function paintAnswerText(r) {
  if (!r) return '';
  if (r.ok) return WANTED_GUEST_TEXT.paint(r.price | 0);
  if (r.reason === 'wait') return WANTED_GUEST_TEXT.wait(r.rest || 0);
  if (r.reason === 'money') return WANTED_GUEST_TEXT.money(r.price | 0);
  return WANTED_GUEST_TEXT[r.reason] || '';
}

// ---------------------------------------------------------------- the guest
// The host's answer to a paint request: pay from his own money. -> the amount paid
export function guestPaintAnswer(world, body, note = null) {
  const r = { ok: !!(body && body.ok), reason: body && typeof body.reden === 'string' ? body.reden : '', price: Math.max(0, Math.floor(Number(body && body.prijs) || 0)), rest: Number(body && body.rest) || 0 };
  let paid = 0;
  if (r.ok && r.price > 0) {
    // de host keek of het geld er was; is het intussen minder, dan gaat wat er is (economy.js blijft de eigenaar van het saldo)
    const due = Math.min(r.price, Math.max(0, Math.floor(world.money || 0)));
    if (due > 0 && betaal(world, due)) { paid = due; if (note) note('Winkels'); }
  }
  const text = paintAnswerText(r);
  if (text && world.addMessage) world.addMessage(text, 4);
  return paid;
}

// ---------------------------------------------------------------- police pressure (G38)
export const clampPressure = (f) => (Number.isFinite(f) ? Math.max(1, Math.min(HEAT_MAX, f)) : 1);
export const pressureEvent = (f) => ({ k: 'politiedruk', f: Math.round(clampPressure(f) * 100) / 100 });
export function readPressure(body) {
  return body && body.k === 'politiedruk' && Number.isFinite(Number(body.f)) ? clampPressure(Number(body.f)) : null;
}
// At the host: the factor of a guest (1 without a message).
export const guestPressure = (world, slot) => clampPressure(world && world.coopPolitiedruk ? world.coopPolitiedruk[slot] : 1);
export function setGuestPressure(world, slot, f) {
  if (!(slot >= 1) || !world) return false;
  (world.coopPolitiedruk || (world.coopPolitiedruk = {}))[slot] = clampPressure(f);
  return true;
}
// At the guest, every frame: send the factor when it changes and every PRESSURE_RESEND_S. factor: reputationlive.js heatFactorNow().
export function guestPressureTick(world, dt, factor, send) {
  const st = world.coopDrukStand || (world.coopDrukStand = { sent: null, since: Infinity });
  st.since += dt;
  const f = clampPressure(factor);
  if (st.sent === f && st.since < PRESSURE_RESEND_S) return false;
  if (!send) return false;
  let ok = false;
  try { ok = send(pressureEvent(f)) !== false; } catch (e) { ok = false; /* the connection is gone for a moment: try again next time */ }
  if (ok) { st.sent = f; st.since = 0; }
  return ok;
}

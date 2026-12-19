import { hoofdspeler } from './players.js';
// Small offences build up "heat" before they cost a wanted star: one bump
// into a patrol car or one pedestrian knocked over out of sight of the
// police is forgiven (a witness may still phone it in, pedestrians.js).
// Seen by a unit, the same offence counts double. Heat cools down again.
//
//   reportCrime(world, kind, { seen }) -> true when it was serious enough to
//   count as a crime for witnesses (a star is given here only when the police
//   saw it, or when the heat piles up far past the limit with a witness close by;
//   a knocked-down pedestrian (pedKill) is always serious enough for a witness to call)

import { noteWantedWhy, WANTED_OWN_CARD } from './wantedwhy.js';
import { devWarn } from './devwarn.js';
import { plekVan, wantedVan, zetWantedVan, getuigeDichtbij, tweedeGetuigeSter } from './coopgezocht.js';
import { heatFactorNow, recordStar } from './reputationlive.js'; // G38: met een slechte naam let de politie beter op
import { bekendFactor } from './gepaktinzet.js';
import { guestPressure } from './multiplayerwanted.js'; // G45: een gast neemt de politiedruk van zijn eigen reputatie mee

// G40 (besluit eigenaar 11-12, niet te snel politie): de drempel lag op 100, zodat één geziene botsing met een politiewagen
// (60 x 2) al een ster gaf. Nu is één geziene kleine overtreding nog een waarschuwing en de tweede binnen de afkoeltijd een ster.
// Een opgestapelde reeks die niemand zag (RAMPAGE_HEAT) geeft alleen een ster als er een getuige bij staat.
export const STAR_HEAT = 130;
export const RAMPAGE_HEAT = 220;
const COOL_PER_S = 7;
const SEVERITY = { pedHit: 45, pedKill: 130, copBump: 60, copHit: 100, drunkDriving: 40, tunedMoped: 30, cashVanBlown: 120, cashVanLoot: 60, autoDiefstal: 130, gunfire: 70, inbraakLawaai: 45 };
// G47: opts.severity overrides the table (a heavier gun counts more, gunfirerules.js); opts.maxStars caps what this offence alone
// can bring (shooting on its own goes no higher than three stars).
const severityOf = (kind, opts) => (Number.isFinite(opts.severity) ? opts.severity : SEVERITY[kind] || 50);
const capOf = (opts) => (Number.isFinite(opts.maxStars) ? opts.maxStars : 5);

// Heat lives on the world (world.crimeHeat), not in this module: another save or a new game starts clean and
// respawnPlayer (world.js) can clear it. Cooling only counts elapsed time: when world.time jumps back (state
// reset, net/serverstaat.js) nothing cools, instead of the negative gap heating it up (#1296).
const ownHeat = (world, now) => world.crimeHeat || (world.crimeHeat = { heat: 0, at: now });
const cool = (h, now) => { h.heat = Math.max(0, h.heat - Math.max(0, now - h.at) * COOL_PER_S); h.at = now; };

export function policeSees(world, slot = 0) {
  const p = (slot > 0 && plekVan(world, slot)) || hoofdspeler(world);
  for (const v of world.vehicles) {
    if (!v.isPolice || v.hijacked || v.wrecked || v.disabled || v.driver === 'player') continue;
    if (v._sees && Math.hypot(v.x - p.x, v.y - p.y) < 55) return true;
  }
  for (const c of world.pedestrians) {
    if (c.isCop && c.state !== 'dead' && c._sees && Math.hypot(c.x - p.x, c.y - p.y) < 32) return true;
  }
  return false;
}

// Samen spelen (#434): de dader is de gast die het voertuig bestuurt (opts.vehicle.coopBestuurder) of opts.dader; zijn misdaden tellen op bij zijn eigen
// gezocht-niveau (world.coopWanted) met zijn eigen warmte. Een voetganger dichtbij is zijn getuige (de host heeft daar de telefoontjes van pedestrians.js voor).
function gastMisdaad(world, slot, kind, opts) {
  const now = world.time || 0, heten = world.coopHeat || (world.coopHeat = {}), h = heten[slot] || (heten[slot] = { heat: 0, at: now });
  cool(h, now);
  const seen = opts.seen ?? policeSees(world, slot);
  // G38/G45: zijn eigen reputatie telt mee (tot x1,5 onder 40); de score blijft op zijn apparaat, alleen de factor komt hier (multiplayerwanted.js)
  h.heat += severityOf(kind, opts) * (seen ? 2 : 1) * guestPressure(world, slot);
  const serious = h.heat >= STAR_HEAT;
  const q = plekVan(world, slot);
  const getuige = !seen && serious && q && getuigeDichtbij(world, q.x, q.y) && getuigeMagSter(kind, wantedVan(world, slot));
  if (serious && (seen || getuige) && wantedVan(world, slot) < capOf(opts)) {
    zetWantedVan(world, slot, wantedVan(world, slot) + 1);
    h.heat = seen ? STAR_HEAT * 0.4 : 0;
  } else if (!seen && tweedeGetuigeSter(world, slot, kind)) h.heat = 0; // #1680: een tweede getuige van een schot, hooguit twee sterren
  return serious;
}

// Besluit 19-12 (#1680): een schot dat alleen een burger ziet geeft maximaal 1 ster; verder omhoog via tweedeGetuigeSter (herhaling of twee getuigen).
const getuigeMagSter = (kind, nu) => kind !== 'gunfire' || nu < 1;

export function reportCrime(world, kind, opts = {}) {
  const dader = opts.dader ?? ((opts.vehicle && (opts.vehicle.coopBestuurder || opts.vehicle.wreckedByGast)) || 0);
  if (dader > 0) return gastMisdaad(world, dader, kind, opts);
  const now = world.time || 0;
  const h = ownHeat(world, now);
  cool(h, now);
  const seen = opts.seen ?? policeSees(world);
  // G38: onder een reputatie van 40 telt hetzelfde vergrijp zwaarder (tot x1,5): de politie kent je en let beter op. Een gast
  // (gastMisdaad) telt met de factor van zijn eigen reputatie, die hij zelf meldt (G45).
  let watch = 1;
  try { watch = heatFactorNow(); } catch (e) { watch = 1; }
  watch *= bekendFactor(world, now); // golf 3 (p29): na een arrestatie kent de politie je een tijd (gepaktinzet.js)
  h.heat += severityOf(kind, opts) * (seen ? 2 : 1) * watch;
  const serious = h.heat >= STAR_HEAT;
  const p = hoofdspeler(world);
  const getuige = !seen && h.heat >= RAMPAGE_HEAT && !!p && getuigeDichtbij(world, p.x, p.y) && getuigeMagSter(kind, world.wanted || 0);
  if (((seen && serious) || getuige) && (world.wanted || 0) < capOf(opts)) {
    world.wanted = Math.min(5, (world.wanted || 0) + 1);
    try { recordStar(world); } catch (e) { devWarn('g38', e); /* de ster staat al; de naam is bijzaak */ }
    world.wantedDecayTimer = 0;
    // the cause on the card (#391): what the police saw, or the pile of small offences that was never seen
    if (!WANTED_OWN_CARD.has(kind)) noteWantedWhy(world, seen || kind === 'gunfire' ? kind : 'overlast');
    h.heat = seen ? STAR_HEAT * 0.4 : 0;
  } else if (!seen && tweedeGetuigeSter(world, 0, kind)) {
    try { recordStar(world); } catch (e) { devWarn('g38', e); }
    world.wantedDecayTimer = 0;
    noteWantedWhy(world, 'getuigeSchot');
    h.heat = 0;
  }
  return serious;
}

// A blown cash van (cashvan.js): the crime belongs to whoever wrecked it. A guest's wreck (v.wreckedByGast or the guest
// still at the wheel, coopbestuur.js) counts for his own wanted level; without the vehicle it always went to the opener.
export const cashVanBlownOpts = (v) => ({ seen: true, vehicle: v });
// Only a van a player wrecked is a crime (#1296): the opener (markWreckedByPlayer), a guest (wreckedByGast) or a guest still
// at the wheel. A van that crashed in traffic on its own gave the opener a star out of nowhere.
export const cashVanHasCulprit = (v) => !!(v && (v.wreckedByPlayer || v.wreckedByGast || v.coopBestuurder));

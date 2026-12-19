// De taxicentrale in je telefoon (#1626, regels in phonediensten.js taxiKomtPlan): bel, betaal de voorrijkosten en na de wachttijd staat er
// een taxi voor je neus: het menu van de taxistandplaats (taxirank.js) gaat open op de plek waar je dan staat, met dezelfde bestemmingen en
// dezelfde rit. Zo sta je nooit meer zonder vervoer in een weiland. Auto, boot en heli laten brengen doet het Garage Knalpot-contact
// (phone.js garageTalk, ownedvehicles.js deliverOwnedVehicle) en een foto als speldoel staat in fotodoellive.js.
// Samen spelen: de telefoon werkt voor een gast in zijn eigen spel en betaalt van zijn eigen geld; de wachttijd en het menu zijn lokaal
// (een gast reist via de kaart, taxirank.js), niets gaat over het net. Geen hostrecht.
import { hoofdspeler } from './players.js';
import { taxiKomtPlan } from './phonediensten.js';
import { playerBusy } from './busy.js';
import { spendMoney } from './wallet.js'; // #1653: de schrijfpoort van world.money

// De haak naar het taxistandplaatsmenu: taxirank.js (met three.js) zet hem; zo blijft dit bestand puur genoeg voor een Node-test.
export const taxiHaak = { open: null, standplaatsen: null };

const BUSY = ['cinematic', 'respawn', 'heliRun', 'pigeon', 'train', 'padel', 'activityGame', 'race', 'challenge', 'mission'];

// De afstand van de speler tot de dichtstbijzijnde taxistandplaats (m); zonder standplaatsen een ruime schatting.
export function afstandTaxi(world, p) {
  let best = Infinity;
  for (const r of (taxiHaak.standplaatsen && taxiHaak.standplaatsen()) || []) best = Math.min(best, Math.hypot(r.x - p.x, r.y - p.y));
  return Number.isFinite(best) ? best : 2500;
}

// Wat de taxicentrale nu kan: het plan (prijs, wachttijd, reden) of de lopende bestelling.
export function taxiAanbod(world) {
  const p = hoofdspeler(world);
  if (!p) return { mag: false, reden: 'Geen speler', prijs: 0, wacht: 0, tekst: '' };
  if (world.taxiKomt) return { mag: false, reden: 'Je taxi is al onderweg', prijs: 0, wacht: Math.max(0, Math.ceil(world.taxiKomt.at - world.time)), tekst: '' };
  const bezig = playerBusy(world, BUSY).busy || !!world.interiorActive || (world.wanted | 0) > 0 || !!p.inVehicle || !!p.swimming;
  const plan = taxiKomtPlan({ afstand: afstandTaxi(world, p), geld: world.money || 0, bezig });
  if (bezig && !plan.reden) plan.reden = 'Niet nu';
  if ((world.wanted | 0) > 0) { plan.mag = false; plan.reden = 'Met de politie op je hielen komt er geen taxi'; }
  else if (p.inVehicle && !plan.mag) plan.reden = plan.reden || 'Je zit al in een voertuig';
  return plan;
}

// Bellen: betalen en de wachttijd start. Geeft { ok, text }.
export function belTaxi(world) {
  const plan = taxiAanbod(world);
  if (!plan.mag) return { ok: false, text: plan.reden };
  spendMoney(world, plan.prijs, 'other');
  world.taxiKomt = { at: world.time + plan.wacht, prijs: plan.prijs };
  return { ok: true, text: plan.tekst };
}

// Elk beeld: is de taxi er? Dan gaat het menu open (niet midden in een missie of filmpje: dan wacht de taxi tot het kan).
export function tickTaxiKomt(world) {
  const k = world && world.taxiKomt;
  if (!k || world.time < k.at) return false;
  const p = hoofdspeler(world);
  if (!p || p.inVehicle || playerBusy(world, BUSY).busy || world.paused || world.uiPaused) return false;
  world.taxiKomt = null;
  world.addMessage('Je taxi staat voor je neus. Waar wil je heen?', 4);
  if (taxiHaak.open) taxiHaak.open(world);
  return true;
}

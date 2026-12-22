// De Parkeerpaal (verzonnen merk; docs/ECHTE-DATA-PARKEREN.md): bij elke parkeerautomaat van de gemeente Groningen koop je met E tijd voor je eigen
// auto in de buurt: stappen van 30 minuten tot de maximale parkeertijd van de zone, voor het tarief van die zone. Het betaalde stuk staat op het
// voertuig (v.bon.betaaldTot, in spelminuten); parkeerbon.js vraagt daar naar voor een naheffing. Per speler: je betaalt van je eigen geld.
// Een gast koopt via de host (multiplayerparkeren.js): zijn voertuig is een kopie bij de host, dus de host beoordeelt en zet het betaalde stuk.
import { hoofdspeler, isGast } from './players.js';
import { chargeMoneyExact } from './wallet.js';
import { getSettings } from './settings.js';
import { PARK, automaatNabij } from './parkeerdata.js';
import { koopStap, betaaldNu, blauweZone } from './parkeerbeleid.js';
import { nuMinuten, isEigen } from './parkeerbon.js';
import { weekdayOf } from './calendar.js';
import { PARKEER_TEKST } from './multiplayerparkeren.js';
import { euroCent } from './geldtekst.js';

const PAAL_R = 2.2;       // m: zo dicht bij de paal werkt E
const VOERTUIG_R = 80;    // m: je eigen auto moet in de buurt staan
const centen = (c) => euroCent(c / 100);

function eigenVoertuigNabij(world, x, y) {
  let best = null, bd = VOERTUIG_R;
  for (const v of world.vehicles || []) {
    if (!isEigen(v) || v.driver) continue;
    const d = Math.hypot(v.x - x, v.y - y);
    if (d < bd) { bd = d; best = v; }
  }
  return best;
}

function nearestPaal(world) {
  if (!PARK.ready || getSettings().parkeerbeleid === false) return null;
  const p = hoofdspeler(world);
  if (!p || p.inVehicle || p.swimming) return null;
  const a = automaatNabij(p.x, p.y, PAAL_R);
  const zone = a && a.zone >= 0 ? PARK.zones[a.zone] : null;
  return zone && zone.cent > 0 ? { a, zone } : null;
}

export function paalPrompt(world) {
  const h = nearestPaal(world);
  if (!h) return null;
  const { a, zone } = h, nu = nuMinuten(world), p = hoofdspeler(world);
  if (isGast(world)) { // een gast koopt via de host: zijn voertuig is daar (multiplayerparkeren.js)
    const gratisG = nu != null && !betaaldNu(zone, weekdayOf(world.calendar.day), world.dayNight.hour);
    return { id: 'parkeerpaal-' + Math.round(a.x) + ',' + Math.round(a.y), x: a.x, y: a.y, h: 1.4, key: 'E', label: 'Parkeerpaal', sub: gratisG ? 'Nu parkeer je hier gratis' : `30 minuten voor je auto, ${centen(zone.cent / 2)} (${centen(zone.cent)} per uur)`, ring: true, dim: gratisG };
  }
  const v = eigenVoertuigNabij(world, p.x, p.y);
  const gratis = nu != null && !betaaldNu(zone, weekdayOf(world.calendar.day), world.dayNight.hour);
  const stap = nu != null && v ? koopStap(zone, nu, (v.bon && v.bon.betaaldTot) || 0) : null;
  let sub;
  if (gratis) sub = blauweZone(zone) ? `Gratis, blauwe zone: hoogstens ${Math.round(zone.maxMin / 6) / 10} uur met parkeerschijf` : 'Nu parkeer je hier gratis';
  else if (!v) sub = `${centen(zone.cent)} per uur, hoogstens ${Math.round((zone.maxMin >= 1440 ? 1440 : zone.maxMin) / 60 * 10) / 10} uur. Zet je auto in de buurt`;
  else if (!stap) sub = 'Je staat al betaald tot de maximale parkeertijd';
  else if ((world.money || 0) < stap.cent / 100) sub = `Te weinig geld (${centen(stap.cent)})`;
  else sub = `${stap.minuten} minuten voor ${centen(stap.cent)} (${centen(zone.cent)} per uur)`;
  return { id: 'parkeerpaal-' + Math.round(a.x) + ',' + Math.round(a.y), x: a.x, y: a.y, h: 1.4, key: 'E', label: 'Parkeerpaal', sub, ring: true, dim: gratis || !v || !stap };
}

function usePaal(world) {
  const h = nearestPaal(world);
  if (!h) return false;
  if (isGast(world)) { // de host beoordeelt en antwoordt (parkeerant); zonder net of zonder antwoord van een oude host verandert er niets
    if (typeof world.coopParkeerStuur === 'function' && world.coopParkeerStuur(world.money || 0) === false) world.addMessage('Parkeerpaal: geen verbinding.', 3);
    return true;
  }
  const p = hoofdspeler(world), nu = nuMinuten(world);
  const v = nu != null ? eigenVoertuigNabij(world, p.x, p.y) : null;
  if (!v) { world.addMessage(PARKEER_TEKST.geenauto(), 3); return true; }
  if (!betaaldNu(h.zone, weekdayOf(world.calendar.day), world.dayNight.hour)) { world.addMessage(PARKEER_TEKST.gratis(), 3); return true; }
  const st = v.bon || (v.bon = {});
  const stap = koopStap(h.zone, nu, st.betaaldTot || 0);
  if (!stap) { world.addMessage(PARKEER_TEKST.max(), 3); return true; }
  const prijs = stap.cent / 100;
  if ((world.money || 0) < prijs) { world.addMessage(`Parkeerpaal: te weinig geld (${centen(stap.cent)}).`, 3); return true; }
  chargeMoneyExact(world, prijs, 'parking');
  st.betaaldTot = stap.eind; st.klaarP = false;
  world.addMessage(`Parkeerpaal: ${stap.minuten} minuten erbij, -${centen(stap.cent)}. Betaald tot ${Math.floor((stap.eind / 60) % 24)}:${String(Math.floor(stap.eind % 60)).padStart(2, '0')}`, 3.5);
  return true;
}

export function tryParkeerpaalInteract(world) {
  const { input } = world;
  if (!input || !(input.wasPressed('e') || input.wasPressed('f'))) return false;
  if (!nearestPaal(world)) return false;
  input.consume('e'); input.consume('f');
  return usePaal(world);
}

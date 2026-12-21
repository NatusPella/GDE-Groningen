// The yellow note under the wiper (golf4-g1, audit voertuigen B10). Park your own vehicle on a cycle path or a footway and, after
// a game hour (a minute) with you out of sight, Hoofdagent Wolthuis (the one with the articles, story step h2-bon) leaves a note: EUR 25.
// No towing: the car stays where it is. Only your own vehicle (the hero car, a bought one) and only where a car may not stand;
// one note per parking: the car has to move before it can earn another. Per player: the note goes to the owner (a bought car of a
// guest is a copy at the host, v.coopBezit.slot): he pays from his own money, with the 'parkeerbon' fine of offences.js.
// Pure apart from the tick over the vehicles of a world; the road test is injected so a test needs no map.
import { roadAllowed } from './roadaccess.js';
import { hoofdspeler } from './players.js';
import { PARK, plekNabij, zoneNabij, terreinOp, GROEPEN, decodeGroep } from './parkeerdata.js'; // Parkeerbeleid van de gemeente Groningen (docs/ECHTE-DATA-PARKEREN.md)
import { beoordeel, terreinBon } from './parkeerbeleid.js';
import { weekdayOf } from './calendar.js';
import { bestelWacht, tikWachten, viaWacht, nieuweWachten } from './parkeerwacht.js'; // de parkeerwacht als figuur: loopt aan, schrijft de bon, loopt weg

export const BON_BEDRAG = 25;
export const BON_NA_S = 60;       // a game hour
const BON_STAP_S = 1;      // checked once a second
const BON_WEG_M = 12;      // the owner is out of sight: further than this from the vehicle
export const BON_TEKST = 'Parkeerbon van Hoofdagent Wolthuis: artikel 5, lid 2, geparkeerd op het fietspad';

export const isEigen = (v) => !!v && !!(v.isHeroCar || v.playerOwned) && !v.isBike && !v.isScooter && !v.isBoat && !v.isHeli && !v.isPlane && !v.farm;

// Does a car stand where it may not: every road within a few metres is a cycle path or a footway
export function staatVerboden(map, v) {
  if (!map || !map.roadsNear) return false;
  const roads = map.roadsNear(v.x, v.y, 3.5);
  return roads.length > 0 && roads.every((r) => roadAllowed(r, 'auto') === false);
}

// One vehicle, one step of BON_STAP_S. st is the vehicle's own state (v.bon, kept by the caller). Returns true when the note comes now.
export function bonStap(st, dt, { stil, verboden, eigenaarWeg }) {
  if (!stil || !verboden) { st.t = 0; if (!stil) st.klaar = false; return false; }
  if (!eigenaarWeg || st.klaar) return false;
  st.t = (st.t || 0) + dt;
  if (st.t < BON_NA_S) return false;
  st.klaar = true; st.t = 0;
  return true;
}

// De klok in spelminuten (dag * 1440 + uur * 60), of null als de wereld er geen heeft.
export function nuMinuten(world) {
  const d = world && world.calendar && world.calendar.day, h = world && world.dayNight && world.dayNight.hour;
  return Number.isFinite(d) && Number.isFinite(h) ? d * 1440 + h * 60 : null;
}
// Wat er onder een stilstaand voertuig ligt: de vak van de gemeente (groep), de betaalzone en het parkeerterrein (OSM). Een keer per parkeren.
function plekContext(v) {
  const p = plekNabij(v.x, v.y, 3.5);
  const groep = p && p.bron === 0 ? GROEPEN[decodeGroep(p.soort)] : null;
  const terrein = terreinOp(v.x, v.y);
  const zone = zoneNabij(v.x, v.y, 25);
  return { groep: groep || (zone && !terrein ? 'betaald' : null), zone: groep || !terrein ? zone : null, terrein: groep ? null : terrein, terreinZone: terrein ? zone : null };
}

// Every frame (from updateOffences); pay(slot, v, soort) settles the note: slot 0 is the host himself. Met \beleid (de instelling Parkeerbeleid)
// gelden ook de regels van parkeerbeleid.js: naheffing in een betaalzone, invalide- en laadplekken, vergunninghouders en het uitrijden van een
// parkeerterrein. Ook voor een gast geldt het: de host beoordeelt het voertuig van die gast (een kopie bij de host) en de gast betaalt de bon zelf; een gast koopt
// parkeertijd via de host (multiplayerparkeren.js).
export function updateParkeerbon(dt, world, pay, beleid = false) {
  if (!world || !world.map || !world.vehicles) return 0;
  world._bonT = (world._bonT || 0) + dt;
  if (world._bonT < BON_STAP_S) return 0;
  const stap = world._bonT; world._bonT = 0;
  const lichamen = [];
  const hs = hoofdspeler(world); if (hs) lichamen.push([0, hs]);
  for (const f of Object.values(world.coopFigures || {})) if (f) lichamen.push([f.slot | 0, f]);
  let n = 0;
  for (const v of world.vehicles) {
    if (!isEigen(v)) continue;
    const st = v.bon || (v.bon = {});
    const stil = !v.driver && !v.road && !v.countryDrive && Math.abs(v.speed || 0) < 0.3;
    if (!stil) {
      st.t = 0; st.klaar = false;
      if (st.sinds != null) { // net weggereden: een parkeerterrein vraagt bij het uitrijden zijn tarief
        const nu = beleid ? nuMinuten(world) : null;
        const c = st.ctx;
        if (nu != null && c && c.terrein && nu - st.sinds >= 5) { const kind = terreinBon(c.terrein, nu - st.sinds, c.terreinZone); if (kind) { pay(v.coopBezit && Number.isFinite(v.coopBezit.slot) ? v.coopBezit.slot : 0, v, kind); n++; } }
        st.sinds = null; st.ctx = null;
      }
      continue;
    }
    const eigenaar = v.coopBezit && Number.isFinite(v.coopBezit.slot) ? v.coopBezit.slot : 0;
    const l = lichamen.find(([s]) => s === eigenaar);
    const eigenaarWeg = !l || Math.hypot((l[1].x || 0) - v.x, (l[1].y || 0) - v.y) > BON_WEG_M;
    if (bonStap(st, stap, { stil, verboden: staatVerboden(world.map, v), eigenaarWeg })) { pay(eigenaar, v); n++; }
    const nu = beleid && PARK.ready ? nuMinuten(world) : null;
    if (nu != null) {
      if (st.sinds == null) { st.sinds = nu; st.ctx = plekContext(v); st.klaarP = false; }
      else if (!st.klaarP && eigenaarWeg && st.ctx) {
        const c = st.ctx;
        const soort = beoordeel({ groep: c.groep || (c.zone ? 'betaald' : 'geen'), zone: c.zone, jsDag: weekdayOf(world.calendar.day), uur: world.dayNight.hour, minuten: nu - st.sinds, betaaldTot: st.betaaldTot || 0, nu });
        if (soort && viaWacht(world)) { if (bestelWacht(world.parkeerwachten || (world.parkeerwachten = nieuweWachten()), v, eigenaar, soort, world.parkeerwachtPad || null)) st.klaarP = true; } // de wacht rekent af als hij de bon schrijft (updateParkeerwachten)
        else if (soort) { st.klaarP = true; pay(eigenaar, v, soort); n++; }
      }
    }
  }
  return n;
}

// Elke frame (updateOffences): de parkeerwachten lopen, schrijven en rekenen af. pay als bij updateParkeerbon. Geeft de wachten die nu klaar zijn.
export function updateParkeerwachten(dt, world, pay) {
  const lijst = world && world.parkeerwachten;
  if (!lijst || !lijst.length) return [];
  const lichamen = [];
  const hs = hoofdspeler(world); if (hs) lichamen.push([0, hs]);
  for (const f of Object.values(world.coopFigures || {})) if (f) lichamen.push([f.slot | 0, f]);
  const feit = (w) => {
    const v = w.auto, l = lichamen.find(([s]) => s === w.slot);
    return {
      weg: !(world.vehicles || []).includes(v) || !!v.driver || !!v.road || !!v.countryDrive || Math.abs(v.speed || 0) >= 0.3,
      eigenaarNabij: !!l && Math.hypot((l[1].x || 0) - v.x, (l[1].y || 0) - v.y) <= BON_WEG_M,
    };
  };
  const melding = (slot, tekst) => { if (slot === 0 && typeof world.addMessage === 'function') world.addMessage(tekst, 3.5); };
  return tikWachten(lijst, dt, feit, pay, melding);
}

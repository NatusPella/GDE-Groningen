// Snelreizen in de wereld (G49): de lijm tussen de halte en de taxistandplaats (bushalte.js, taxirank.js) en de rit van Reis erheen
// (reiskaart.js reisOptieVoor, reisrit.js startMeerijden). De regels en de bestemmingen staan in fasttravel.js (puur, met test).
// Samen spelen: alleen jij reist; zie fasttravel.js.
import { hoofdspeler } from './players.js';
import { fastTravelPlaces, pickDestinations, fastTravelBlock, destinationRow } from './fasttravel.js';
import { reisOptieVoor } from './reiskaart.js';
import { gateWhy } from './playergate.js';
import { worldTownSigns } from './worldplaces.js';
import { getHomeForRender } from './home.js';
import { getUserWaypoint } from './goal.js';
import { closeShopMenu } from './shopui.js';
import { revealTravelTarget } from './fogmasklive.js'; // playtest 19-12: een snelreis onthult alleen het doel
import { OV_MIN_M, TAXI_MIN_M } from './ovopties.js';

export const MODE_MIN_M = { bus: OV_MIN_M, taxi: TAXI_MIN_M };
const MAX_RIJEN = 9;

// Waarom nu niet, of ''.
export function fastTravelWhy(world) {
  const p = hoofdspeler(world);
  return fastTravelBlock({ wanted: world.wanted | 0, gate: gateWhy(world, 'ov') || '', vehicle: !!p.inVehicle, swimming: !!(p.swimming || p.water) });
}

function plekken(world) {
  const home = (getHomeForRender() || [])[0] || null;
  return fastTravelPlaces({ landmarks: (world.map && world.map.meta && world.map.meta.landmarks) || [], towns: worldTownSigns() || [], home, waypoint: getUserWaypoint() });
}

// De bestemmingen met hun rit vanaf de plek van de speler: [{ place, optie }]. Eén keer per menu (de bus rekent per doel zijn lijnen).
export function fastTravelChoices(world, mode) {
  const p = hoofdspeler(world);
  return pickDestinations(plekken(world), p, { minM: MODE_MIN_M[mode] || 0, max: MAX_RIJEN, route: (pl) => reisOptieVoor(world, pl, mode) })
    .map((c) => ({ place: c.place, optie: c.route }));
}

// Reis: dezelfde rit als Reis erheen. Geeft de tekst voor de statusbalk.
export function startFastTravel(world, place, optie) {
  const why = fastTravelWhy(world);
  if (why) { world.addMessage(why, 3); return why; }
  if (!optie || !optie.afford) { const r = (optie && optie.blokkade) || 'Dat kan nu niet'; world.addMessage(r, 3); return r; }
  closeShopMenu();
  // reisrit.js laadt via prompts.js deze module terug in: dynamisch, zodat er geen importkring ontstaat
  const dest = { x: place.x, y: place.y, name: place.name.replace(/^Je doel: /, '') };
  revealTravelTarget(dest.x, dest.y);
  import('./reisrit.js').then((m) => m.startMeerijden(world, optie, dest)).catch((e) => console.warn('snelreizen', e));
  return optie.id === 'taxi' ? 'De taxi rijdt voor' : 'De bus komt eraan';
}

// Een menusectie (shopui.js) voor een halte of standplaats.
export function fastTravelSection(world, mode, { title, note, color }) {
  const why = fastTravelWhy(world);
  const gast = world.coopRole === 'client';
  const keuzes = fastTravelChoices(world, mode);
  return {
    title, note: why ? `${note} ${why}.` : note,
    items: keuzes.map(({ place, optie }) => {
      const r = destinationRow(place, optie, { gast });
      return {
        id: `reis-${mode}-${r.id}`, label: r.label, desc: r.desc, cols: [], verb: 'Reizen voor', price: r.price, swatch: [color],
        disabled: why || (!r.afford ? (optie && optie.price > world.money ? 'Te weinig geld' : r.blokkade) : undefined),
        buy() { return startFastTravel(world, place, optie); },
      };
    }),
  };
}

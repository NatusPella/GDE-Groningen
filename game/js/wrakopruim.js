// Opruimen van wrakken (#436): pure regel, zonder three.js of een wereld, zodat een test hem kan dekken.
// Een wrak blijft roken waar het stierf tot de speler ver genoeg weg is; pas als er te veel liggen gaat de
// verste weg. In Samen spelen telt de afstand tot de dichtstbijzijnde speler (coopfoci.js), niet alleen tot
// de gastheer: anders verdween een wrak waar een gast naast stond omdat de gastheer aan de andere kant van
// de stad liep. Wat van een speler is (zijn eigen auto, een missieauto, een auto in de garage) blijft staan.
import { minAfstand } from './coopfoci.js';

export const MAX_WRAKKEN = 12;

// Blijft dit wrak bewaard, hoe vol het ook staat? Wat van een speler is, blijft: zijn eigen auto,
// een missieauto, de Escapade en een auto die in de garage staat (repairVehicle kan hem opknappen).
function beschermd(v) {
  return v.driver === 'player' || !!v.missionCar || !!v.playerOwned || !!v.homeStored || !!v.isHeroCar;
}

// De wrakken die weg mogen: de verste eerst, net zoveel als er boven de grens liggen.
// foci: [{ x, y }] van alle spelers (de gastheer en elke losse groep); zonder foci telt niets als dichtbij.
export function kiesWrakkenVoorOpruimen(voertuigen, foci, max = MAX_WRAKKEN) {
  const kandidaten = [];
  for (const v of voertuigen || []) {
    if (!v || !v.wrecked || v.sinking || v.sunk || beschermd(v)) continue;
    const d = minAfstand(foci, v.x, v.y);
    // een wrak zonder bruikbare plek is nooit "dichtbij": die mag als eerste weg
    kandidaten.push({ v, d: Number.isFinite(d) ? d : Infinity });
  }
  const teVeel = kandidaten.length - Math.max(0, Math.floor(max));
  if (teVeel <= 0) return [];
  kandidaten.sort((a, b) => b.d - a.d);
  return kandidaten.slice(0, teVeel).map((k) => k.v);
}

// Een wrak in het water blijft niet liggen (#1696, B16): wat open water raakt zakt weg en verdwijnt, zoals een gewone auto die het kanaal in rijdt.
// Wat van een speler is blijft (zie beschermd): dat gaat naar de garage of de werf, niet naar de bodem. Boten, treinen en vliegtuigen horen
// bij hun eigen regel. isWet(x, y, z) is de watertoets van de kaart (overOpenWater), los te geven voor de test.
// Samen spelen: de wereld draait bij de host, voor iedereen gelijk; een wrak naast een gast zinkt dus ook (geen afstand tot een speler).
export function kiesWrakkenInWater(voertuigen, isWet) {
  const uit = [];
  if (typeof isWet !== 'function') return uit;
  for (const v of voertuigen || []) {
    if (!v || !v.wrecked || v.sinking || v.sunk || beschermd(v)) continue;
    if (v.isBoat || v.isTrain || v.isTram || v.isPlane) continue;
    if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) continue;
    if (isWet(v.x, v.y, v.z || 0)) uit.push(v);
  }
  return uit;
}

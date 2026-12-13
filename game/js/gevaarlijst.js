// Gevaar telt voor iedereen (golf5-h5, audit npc-verkeer 3 tot 6). De straat reageerde op schoten, richten en groeten alleen van de speler
// die het spel opende (hoofdspeler(world), world.weapon, world.input van de host). Een gast met een wapen schoot dus naast een voetganger
// zonder dat iemand schrok. Hier staat de lijst van wie er op deze wereld een gevaar vormt, voor elke speler gelijk:
//  - bronnenVan(world): elke speler te voet of in een voertuig met plek, wapen en of hij richt of net schoot;
//  - gastSchoten(world, gezien): de nieuwe schoten van gasten sinds de vorige aanroep, als gebeurtenissen voor pedestrians.js;
//  - richtBron(bronnen, x, y, bereik): de dichtstbijzijnde richtende speler binnen bereik.
// De misdaad en het gezocht-niveau van een gast blijven bij zijn eigen niveau (coopgezocht.js, coopbestuur.js gastAanval): deze gebeurtenissen
// hebben dus crime: false, ze laten mensen alleen schrikken, vluchten en kijken.
// Pure logica zonder three.js, getest in scripts/politie_gevaar_test.mjs.
import { isRangedWeapon } from './weapons.js';
import { KNOP_AANVAL } from './coopspeler.js';
import { gastLichamen, invoerVan } from './coopbestuur.js';
import { hoofdspeler } from './players.js';

export const SCHOT_BEREIK = 42;    // m: zo ver horen voetgangers een schot (zoals het schot van de speler zelf)
export const RICHT_BEREIK = 9;     // m: zo dichtbij een richtend wapen laat een voetganger vluchten (FLEE_TRIGGER_RADIUS)

// Alle spelers als bronnen: { slot, x, y, lichaam, wapen, richt, voet }. De speler zelf (slot 0) richt als hij een afstandswapen vasthoudt
// en de aanvalsknop (muis) indrukt; een gast als zijn ontvangen wapen een schietwapen is en zijn aanvalsknop in de invoer staat.
export function bronnenVan(world, hostRicht = false) {
  const uit = [];
  const h = hoofdspeler(world);
  if (h) uit.push({ slot: 0, x: h.x, y: h.y, lichaam: h, wapen: world.weapon, richt: !!hostRicht, voet: true });
  for (const [slot, l] of gastLichamen(world)) {
    const st = (world.coopWapens || {})[slot], inv = invoerVan(world, slot);
    const wapen = st ? st.w : '';
    const zit = !!(l.inVehicle || l.inVeh || l.coopBestuurt);
    const knop = !!(inv && ((inv.buttons | 0) & KNOP_AANVAL));
    uit.push({ slot, x: l.x, y: l.y, lichaam: l, wapen, richt: !!wapen && isRangedWeapon(wapen) && knop && !zit && l.state !== 'dead', voet: !zit });
  }
  return uit;
}

// De dichtstbijzijnde bron die richt, binnen bereik van (x, y); anders null.
export function richtBron(bronnen, x, y, bereik = RICHT_BEREIK) {
  let best = null, bd = bereik;
  for (const b of bronnen) {
    if (!b.richt || !b.voet) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bd) { bd = d; best = b; }
  }
  return best;
}

// De nieuwe schoten van gasten: elk wapen heeft een teller (coopwapen.js, st.teller) die per schot of zwaai omhoog gaat. gezien: een Map slot -> teller
// die de aanroeper bewaart. Alleen een schietwapen telt (een slag is geen knal). De eerste keer dat een plek wordt gezien telt niet mee:
// een gast die net aansluit laat niemand schrikken om een oude teller.
export function gastSchoten(world, gezien, nu) {
  const uit = [];
  for (const [slot, l] of gastLichamen(world)) {
    const st = (world.coopWapens || {})[slot];
    if (!st) { gezien.delete(slot); continue; }
    const vorige = gezien.get(slot);
    gezien.set(slot, st.teller | 0);
    if (vorige === undefined || (st.teller | 0) <= vorige) continue;
    if (!st.w || !isRangedWeapon(st.w)) continue;
    uit.push({ kind: 'shot', x: l.x, y: l.y, r: SCHOT_BEREIK, crime: false, slot, tijd: nu });
  }
  return uit;
}

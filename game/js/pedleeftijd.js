// De leeftijd van een voetganger bij zijn geboorte in de wereld (#1460): leest de plek, het uur, de weekdag en de buurt en kiest zijn categorie uit
// leeftijdVerdeling (leeftijdverdeling.js). Alleen de kleine lijm tussen de pure modules en de wereld; geen three.
// De buurtbron is los gekoppeld: wie buurtmix.js (CBS-profielen per buurt) laadt, roept zetBuurtBron((x, y) => mixVan(index.at(x, y))) aan; zonder bron geldt het landelijk gemiddelde.
// Samen spelen: de gastheer bepaalt de categorie en stuurt hem mee (coopextra.js, uiterlijkvlag); een gast gebruikt `zetLeeftijdVanNet`.

import { leeftijdVan, migreerLeeftijd, profielVan, hulpmiddelVan, leeftijdCodeVan, leeftijdVanCode } from './leeftijd.js';
import { leeftijdVerdeling, plekVoorWijk, isSchoolvakantie } from './leeftijdverdeling.js';
import { dayState } from './daynight.js';
import { wijkProfileAt } from './trafficfleet.js';
import { weekdayOf } from './calendar.js';

let buurtBron = null;
export function zetBuurtBron(fn) { buurtBron = typeof fn === 'function' ? fn : null; }

const NABIJ_M = 45;
// Wat staat er dichtbij (een lijst uit de kaart, als hij er is: scholen, speelplekken, zorgcentra, horeca); alles is optioneel.
function nabijVan(map, x, y) {
  const m = (map && map.meta) || {};
  const dicht = (lijst) => { if (!Array.isArray(lijst)) return false; for (let i = 0; i < lijst.length; i++) if (Math.hypot(lijst[i].x - x, lijst[i].y - y) < NABIJ_M) return true; return false; };
  return { horeca: dicht(m.horeca), school: dicht(m.schools || m.scholen), speelplek: dicht(m.playgrounds || m.speelplekken), zorg: dicht(m.careHomes || m.zorgcentra), zwembad: dicht(m.pools || m.zwembaden), strand: dicht(m.beaches || m.stranden) };
}

// De verdeling op een plek en tijd van de wereld (ook te gebruiken door de menigte en de verre menigte).
export function verdelingOp(world, x, y) {
  let wijk = 'standaard';
  try { wijk = wijkProfileAt(world.map, x, y).key; } catch (e) { wijk = 'standaard'; }
  const uur = world && world.dayNight ? dayState(world).hour : 12;
  const dag = world && world.calendar && Number.isFinite(world.calendar.day) ? world.calendar.day : 4;
  const weekdag = Number.isFinite(dag) ? weekdayOf(dag) : 3;
  const plek = plekVoorWijk(wijk, uur, nabijVan(world.map, x, y));
  return leeftijdVerdeling(buurtBron ? buurtBron(x, y) : null, uur, weekdag, plek, { dag, vakantie: isSchoolvakantie(dag) });
}

// Legt de categorie vast op de voetganger (eenmalig); personages met een eigen look en agenten houden hun eigen leeftijd.
export function zetLeeftijd(ped, world, x = ped.x, y = ped.y) {
  if (ped.ageCat) return ped.ageCat;
  if (ped.isCop || ped.look) { ped.ageCat = ped.isCop ? 'volwassen' : migreerLeeftijd(ped.look && ped.look.age); }
  else {
    let g = null;
    try { g = verdelingOp(world, x, y); } catch (e) { g = null; }
    const l = leeftijdVan(ped._lookSeed ?? 0, g ? { gewichten: g } : null);
    ped.ageCat = l.cat;
    ped.ageT = l.t;
  }
  if (ped.ageCat === 'kind' && !Number.isFinite(ped.ageT)) ped.ageT = leeftijdVan(ped._lookSeed ?? 0, { cat: 'kind' }).t;
  const p = profielVan(ped.ageCat);
  if (ped.ageCat === 'bejaard' && ped.hulpmiddel === undefined) {
    // bij een zorgcentrum lopen veel bejaarden met een rollator, in een park en op een plein of markt vaker met een stok
    let factor = 1;
    try { const wereld = world.map && world.map.meta, dicht = (lijst) => Array.isArray(lijst) && lijst.some((q) => Math.hypot(q.x - x, q.y - y) < NABIJ_M); factor = dicht(wereld && (wereld.careHomes || wereld.zorgcentra)) ? 4 : 1; } catch (e) { factor = 1; }
    ped.hulpmiddel = hulpmiddelVan(ped._lookSeed ?? 0, factor);
  }
  if (ped.paceMul == null) ped.paceMul = ped.hulpmiddel ? p.loopSnelheid * 0.85 : p.loopSnelheid;   // kinderen lopen sneller, bejaarden langzamer (met hulpmiddel 0,6)
  return ped.ageCat;
}

// Van het net: de gastheer stuurt de categorie als een getal (leeftijd.js leeftijdCodeVan: 1 tot 4, 5 en 6 een bejaarde met stok of rollator, 0 onbekend); de gast zet hem zonder te rekenen.
export const leeftijdCode = (ped) => leeftijdCodeVan(typeof ped === 'string' ? { ageCat: ped } : ped);
export function zetLeeftijdVanNet(ped, code) {
  const l = leeftijdVanCode(code);
  if (!l) return;
  ped.ageCat = l.cat;
  if (l.cat === 'kind') ped.ageT = leeftijdVan(ped._lookSeed ?? 0, { cat: 'kind' }).t;
  if (l.cat === 'bejaard') ped.hulpmiddel = l.hulpmiddel;
}

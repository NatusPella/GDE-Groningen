// De leeftijdscategorie van een voetganger (#1460, leeftijd.js): student, volwassen of bejaard. Er zijn geen minderjarige personages (besluit eigenaar 19-12): elke oude waarde
// 'child', 'kind', 'tiener' of 'young' is student (leeftijd.js migreerLeeftijd). Pure module.
import { categorieVan, leeftijdVan, hulpmiddelVan, STANDAARD_VERDELING } from './leeftijd.js';

// De categorie van een voetganger; ontbreekt hij, dan wordt hij hier vastgelegd uit zijn zaad (deterministisch), zodat de renderer en de simulatie hetzelfde zien.
export function pedLeeftijd(ped) {
  if (!ped) return 'volwassen';
  if (ped.ageCat) return categorieVan({ ageCat: ped.ageCat });
  if (ped.isCop) ped.ageCat = 'volwassen';
  else if ((ped.look && ped.look.age) || ped.child || ped.minor || ped.kid || ped.age) ped.ageCat = categorieVan({ child: ped.child, minor: ped.minor, kid: ped.kid, age: ped.age, look: ped.look });   // een personage met een eigen look: zijn eigen leeftijd
  else ped.ageCat = leeftijdVan(ped._lookSeed ?? 0, { gewichten: STANDAARD_VERDELING }).cat;
  return ped.ageCat;
}

// Het hulpmiddel van een bejaarde (stok of rollator), bij zijn geboorte vastgelegd (pedleeftijd.js zetLeeftijd) of uit het zaad; anders null. Alleen uiterlijk en animatie:
// voor schade, doelwit, beroving en verkeer is een bejaarde een volwassene.
export function pedHulpmiddel(ped) {
  if (!ped || pedLeeftijd(ped) !== 'bejaard') return null;
  if (ped.hulpmiddel === undefined) ped.hulpmiddel = hulpmiddelVan(ped._lookSeed ?? 0, 1);
  return ped.hulpmiddel || null;
}

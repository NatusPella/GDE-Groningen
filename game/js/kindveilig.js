// Kinderen en tieners (categorie 'kind', leeftijd.js) zijn nooit slachtoffer en nooit in een 18+-context (besluit eigenaar 19-12, #1460, constitution 6).
// Dit is de ENIGE plek die beslist wie een kind is en wat er voor kinderen niet kan; combat.js, aimassist.js, pedestrians.js, vehiclehit.js en
// vehicle/traffic.js vragen het hier. Pure module (geen three, geen DOM).
//  1. niet te raken: geen schade, geen ragdoll, geen bloed, geen gore, geen kill-teller; kogels en slagen gaan erlangs; de richthulp slaat ze over;
//     een explosie of een auto raakt ze niet (ze schrikken en lopen weg); niet te beroven, gijzelen of als doelwit te kiezen
//  2. verkeer remt ruim voor ze (grotere veiligheidsmarge dan voor een volwassene), en mist ze nooit door afleiding
//  3. altijd volledig gekleed (T-shirt en korte broek; badkleding alleen badshort met UV-shirt of badpak met mouwen, in water- en strandcontexten); niet uit te kleden
//  4. nooit in een 18+-plek (kroeg, club, sekshop, casino, wapenwinkel, politieverhoor, uitgaansgebied) en niet in een missie met geweld
// Samen spelen: de categorie van een NPC komt uit zijn zaad en de gastheer stuurt hem mee (coopextra.js); een medespeler is nooit een kind (Tammo en Tessa zijn student).

import { categorieVan, leeftijdVan, migreerLeeftijd } from './leeftijd.js';

export const KIND_VERBODEN_PLEKKEN = Object.freeze(['kroeg', 'cafe_nacht', 'club', 'uitgaan', 'sekshop', 'casino', 'wapenwinkel', 'politieverhoor', 'industrie', 'gokhal', 'coffeeshop']);
export const KIND_VERKEER = Object.freeze({ zijmarge: 3.2, kijkVooruit: 42, remFactor: 0.8, snelheidInBuurt: 6 });   // m, m, aandeel van de rem, m/s binnen de marge
// Een voetganger die niet bij zijn geboorte een categorie kreeg (nachtgroepen, scènefiguren, oude routes): nooit een kind, want de plek en het uur zijn dan niet bekend.
export const ZONDER_KINDEREN = Object.freeze({ kind: 0, student: 0.2, volwassen: 0.62, bejaard: 0.18 });
export const KIND_BAD_STUKKEN = Object.freeze({ man: ['badshort', 'uvshirt'], vrouw: ['badpak_mouw'] });

// Wie is een kind? Een ped met ageCat, een look met age ('child'/'kind'), of een vlag (child, minor, kid). Een lege of onbekende waarde is geen kind.
export const isKind = (e) => !!e && categorieVan(e) === 'kind';

// De categorie van een voetganger; ontbreekt hij, dan wordt hij hier vastgelegd uit het zaad (deterministisch), zodat de veiligheid nooit van de renderer afhangt.
export function pedLeeftijd(ped, gewichten = null) {
  if (!ped) return 'volwassen';
  if (ped.ageCat) return migreerLeeftijd(ped.ageCat);
  const expliciet = categorieVan({ child: ped.child, minor: ped.minor, kid: ped.kid, age: ped.age, look: ped.look });
  if (ped.isCop) ped.ageCat = 'volwassen';
  else if (ped.look && ped.look.age || ped.child || ped.minor || ped.kid || ped.age) ped.ageCat = expliciet;   // een personage met een eigen look: zijn eigen leeftijd
  else {
    const l = leeftijdVan(ped._lookSeed ?? 0, { gewichten: gewichten || ZONDER_KINDEREN });
    ped.ageCat = l.cat;
  }
  if (ped.ageCat === 'kind') ped.ageT = Number.isFinite(ped.ageT) ? ped.ageT : leeftijdVan(ped._lookSeed ?? 0, { cat: 'kind' }).t;
  return ped.ageCat;
}
export const pedIsKind = (ped) => pedLeeftijd(ped) === 'kind';

// 1. niet te raken. Elke plek waar iets een voetganger kan schaden, vraagt dit eerst.
export const kanGeraaktWorden = (ped) => !pedIsKind(ped);
export const kanDoelwitZijn = (ped) => !pedIsKind(ped);
export const kanBerooptWorden = (ped) => !pedIsKind(ped);
export const kanUitgekleedWorden = (ped) => !pedIsKind(ped);
export const magInMissieMetGeweld = (ped) => !pedIsKind(ped);
export function filterDoelwitten(lijst) { return (lijst || []).filter(kanDoelwitZijn); }

// Wat doet een kind als er iets gebeurt? Een korte schrik en wegrennen van de bron; nooit schade.
export function schrikVan(ped, bron) {
  if (!ped || !bron) return null;
  const dx = ped.x - bron.x, dy = ped.y - bron.y, d = Math.hypot(dx, dy) || 1;
  return { actie: 'wegrennen', dx: dx / d, dy: dy / d, duur: 3.5, schade: 0, ragdoll: false, bloed: false };
}

// 2. verkeer: de lijst van kinderen dicht bij de speler (ververst door pedestrians.js, een paar keer per seconde), voor walkerAheadLimit in vehicle/traffic.js.
const nabij = [];
export function verversKinderen(peds, px, py, straal = 110) {
  nabij.length = 0;
  const r2 = straal * straal;
  for (let i = 0; i < peds.length; i++) {
    const p = peds[i];
    if (p.state === 'dead' || p.hidden) continue;
    const dx = p.x - px, dy = p.y - py;
    if (dx * dx + dy * dy > r2) continue;
    if (pedIsKind(p)) nabij.push(p);
  }
  return nabij;
}
export const kinderenNabij = () => nabij;

// De remsnelheid voor een kind vooruit: a = afstand tot de stopplek (m, gemeten langs het pad), decel = remvermogen van de auto. Pure rekenregel.
export function kindRemSnelheid(stopS, decel) {
  return Math.sqrt(2 * decel * KIND_VERKEER.remFactor * Math.max(0, stopS));
}

// 3. kleding. Past een look aan zodat een kind altijd gekleed is (nooit ondergoed, nooit een basislaag alleen); badkleding in een water- of strandcontext.
export function kindLook(look, ctx = {}) {
  const l = { ...(look || {}) };
  l.age = 'child';
  l.ageCat = 'kind';
  l.top = 'tee';
  l.bottom = 'shorts';
  l.volume = null;            // de kledingvolumes van volwassen stukken (pak, jas) gaan er niet op; ensureCoverage vult T-shirt en korte broek aan
  l.detail = null;
  l.acc = null;               // geen sieraden, horloge of handschoenen
  l.facial = 'none';
  l.scarf = false;
  l.shades = false;
  l.umbrella = ctx.rain ? l.umbrella ?? null : null;
  if (ctx.water || ctx.strand || ctx.zwembad) { l.badkleding = true; l.top = 'uvshirt'; l.bottom = 'badshort'; }
  if (l.hat && l.hat !== 'cap' && l.hat !== 'beanie') l.hat = null;
  return l;
}
// Is deze kledingset veilig voor een kind? (voor tests en de kledingpools): geen onderkleding-alleen, geen 18+-stukken.
export function kledingVeiligVoorKind(look) {
  if (!look) return false;
  if (look.top == null || look.bottom == null) return false;
  if (look.volume && look.volume.length) return false;
  if (look.badkleding) return look.top === 'uvshirt' && (look.bottom === 'badshort' || look.bottom === 'badpak_mouw');
  return look.top === 'tee' && (look.bottom === 'shorts');
}

// 4. plekken.
export function kindMagOpPlek(plek) { return !KIND_VERBODEN_PLEKKEN.includes(plek); }
// Geeft de categorie die een binnen- of missiefiguur mag hebben: in een 18+-plek wordt een kind een volwassene (het figuur wordt niet getoond als kind).
export function categorieVoorPlek(cat, plek) { return migreerLeeftijd(cat) === 'kind' && !kindMagOpPlek(plek) ? 'volwassen' : migreerLeeftijd(cat); }

// Een dialoogregel van een kind mag geen 18+-inhoud verwachten (alleen wat het spel al kent): hier de lijst met woorden die in kinderregels niet mogen.
export const KIND_TEKST_VERBODEN = Object.freeze(/\b(bier|wijn|wodka|jenever|sigaret|shag|joint|wiet|casino|gokken|gokkast|sex|seks|bloot|neuken|dood\s?schieten|schiet je dood)/i);
export const kindTekstOk = (t) => !KIND_TEKST_VERBODEN.test(String(t || ''));

// De twee haken van #1679 die nog los hingen: helpPassant (iemand overeind helpen die ligt) en passantDuwen (iemand omver lopen).
// buurtgroet.js heeft de haken en het dagplafond (STRAAT_HAKEN); hier staan de regels wanneer ze afgaan, puur en zonder DOM, klok of toeval
// (de beller geeft de tijd en een worp 0..1). passanthulplive.js hangt ze aan E, aan de speler en aan de reputatie.
//  - helpOp: een voetganger die op de grond ligt (na een val, een aanrijding, een duw) en niet dood is, mag je overeind helpen met E.
//    Hij staat meteen op en bedankt je; je naam stijgt een tikje (helpPassant). Zijn eigen opstatijd verdwijnt: hij hoeft niet te wachten.
//  - duwTik: te voet hard tegen een voetganger opbotsen (sprint) is duwen: een mopper van hem en een tikje van je naam (passantDuwen), één
//    keer per voetganger per 8 s. Geen schade, geen ster, geen getoond geweld; hij wordt hooguit opzij geschoven (player.js doet dat al).
// Samen spelen: per speler en lokaal. Elke speler helpt of duwt in zijn eigen wereldbeeld; de naam en het dagplafond zijn van die speler
// (#429). De voetganger is van de wereld: bij een gast tekent de snapshot hem al staand of liggend, het opstaan zelf is dus voor wie het spel opende.
export const HELP = Object.freeze({ afstand: 2.3, wacht: 0.8 });
export const DUW = Object.freeze({ minSnelheid: 4.6, rand: 0.2, cooldown: 8, duwS: 0.8 });

export const BEDANKT = Object.freeze(['Dank je wel! Dat was een vervelende val.', 'Och, dank je. Ik zag sterretjes.', 'Lief van je. Het gaat wel weer.', 'Bedankt, joh. Niet iedereen kijkt om.']);
export const BOOS = Object.freeze(['Hé, kijk uit!', 'Nou, zeg! Doe maar rustig aan.', 'Ik was hier eerst!', 'Rennen doe je maar in het park.']);

const fin = Number.isFinite;
const pick = (lijst, roll) => lijst[Math.min(lijst.length - 1, Math.floor((fin(roll) ? Math.max(0, roll) : 0) * lijst.length))];

// Ligt deze voetganger en is hij te helpen? ped: { state, isCop, ragdoll: { phase, dead, hitAt } , _geholpen }, nu: world.time.
export function ligtOpGrond(ped, nu) {
  const rd = ped && ped.ragdoll;
  if (!rd || rd.dead || ped.state === 'dead' || ped.isCop || ped._geholpen) return false;
  if (rd.phase === 'pending' || rd.phase === 'getup') return false;          // hij ligt nog niet of staat al op
  return !(fin(rd.hitAt) && nu - rd.hitAt < HELP.wacht);                       // vlak na de klap eerst even laten liggen
}

// De dichtstbijzijnde voetganger die je kunt helpen vanaf p, of null. peds: lijst; p: { x, y }.
export function helpKans(peds, p, nu) {
  if (!Array.isArray(peds) || !p) return null;
  let best = null, bd = HELP.afstand;
  for (const ped of peds) {
    if (!ligtOpGrond(ped, nu)) continue;
    const d = Math.hypot(ped.x - p.x, ped.y - p.y);
    if (d < bd) { bd = d; best = ped; }
  }
  return best;
}

// Help hem overeind: de rustpoging van de ragdoll (lieFor 0) en de bedankregel. Geeft { regel } of null.
export function helpOp(ped, nu, roll = 0.5) {
  if (!ligtOpGrond(ped, nu)) return null;
  ped.ragdoll.lieFor = 0;
  ped.ragdoll.downT = Math.max(ped.ragdoll.downT || 0, 4.1);   // ragdoll.js laat hem opstaan zodra hij sliep of langer dan 4 s lag
  ped._geholpen = true;
  const regel = pick(BEDANKT, roll);
  ped.speechText = regel;
  ped.speechUntil = nu + 3.2;
  return { regel };
}

// Botst deze speler (te voet, snelheid speed m/s) zo hard tegen ped dat het duwen is? Geeft de regel van de voetganger of null.
// p: { x, y, radius }, ped: { x, y, radius, state, isCop, ragdoll, _duwAt }.
export function duwTik(p, speed, ped, nu, roll = 0.5) {
  if (!p || !ped || !(speed >= DUW.minSnelheid)) return null;
  if (ped.isCop || ped.state === 'dead' || ped.ragdoll || ped.inVehicle) return null;
  if (nu - (ped._duwAt ?? -99) < DUW.cooldown) return null;
  const min = (p.radius || 0.4) + (ped.radius || 0.35) + DUW.rand;
  if (Math.hypot(p.x - ped.x, p.y - ped.y) > min) return null;
  ped._duwAt = nu;
  return pick(BOOS, roll);
}

// De haak die player.js aanroept (zonder iets te importeren dat zwaar is); passanthulplive.js zet hem.
export const passantHaak = { duw: null };

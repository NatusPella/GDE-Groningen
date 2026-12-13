// Samen spelen (#95): welke figuren van andere spelers staan in de wereld? Pure
// planning (geen three.js), zodat het testbaar is: coopfigures3d.js maakt, verplaatst
// en ruimt de modellen op volgens dit plan.
import { UPPER } from './animstate.js';

// have = plekken waarvoor al een model bestaat; figuren = world.coopFigures ({ slot: figuur })
// Geeft { add: [figuur], remove: [plek], keep: [figuur] }. Een figuur zonder geldige plek of positie telt niet mee.
export function planFigures(have, figuren) {
  const want = Object.values(figuren || {}).filter((f) => f && Number.isInteger(f.slot) && f.char && Number.isFinite(f.x) && Number.isFinite(f.y));
  const wantSlots = new Set(want.map((f) => f.slot));
  const haveSet = new Set(have);
  return {
    add: want.filter((f) => !haveSet.has(f.slot)),
    keep: want.filter((f) => haveSet.has(f.slot)),
    remove: [...haveSet].filter((s) => !wantSlots.has(s)),
  };
}

// De figuur die voor deze speler getekend wordt: zijn online-avatar, nooit zijn verhaalrol (#455).
export const figuurChar = (f) => (f && f.avatar && f.avatar.char) || (f && f.char) || '';

// Een model moet opnieuw gebouwd worden als de figuur van personage is veranderd (andere speler op dezelfde plek).
export const needsRebuild = (modelChar, figuur) => modelChar !== figuurChar(figuur);

// Loopsnelheid voor de animatie uit de verplaatsing sinds het vorige frame (op een client heeft een figuur geen snelheid).
export function walkSpeed(prev, cur, dt) {
  if (!prev || !(dt > 0)) return 0;
  const v = Math.hypot(cur.x - prev.x, cur.y - prev.y) / dt;
  return Number.isFinite(v) && v < 40 ? v : 0; // een sprong (teleport) telt niet als rennen
}

// Richt deze medespeler? Dan het wapen (voor applyAttackPose), anders null. De bovenlijflaag 'aim' komt via het snapshot (coopUpper,
// animstate.js encodeUpper); zonder dit argument hield zijn figuur de loop 50 graden omhoog en de steunhand los van het wapen.
const AIM_UPPER = UPPER.indexOf('aim');
export const remoteAim = (f) => (f && f.coopWapen && (f.coopUpper | 0) === AIM_UPPER ? f.coopWapen : null);

// #1350/#1474: de lappenpop van een neergeslagen medespeler (coopfigures3d.js). Pure stand per beeld, uit het veld 'down' van het
// snapshot: 'val' (net neer: maak de pop), 'ligt', 'op' (weer rechtop: state 'alive' laat ragdoll.js de pop oplossen) of 'staat'.
// De pop is een dood-stand (geen eigen opstaan: wie neer is, blijft liggen tot het snapshot zegt dat hij op is).
export function ligStand(f, neer) {
  if (!f) return 'staat';
  if (neer) {
    if (f.state === 'neer') return 'ligt';
    f.state = 'neer';
    return f.ragdoll ? 'ligt' : 'val';
  }
  if (f.state === 'neer') { f.state = 'alive'; return 'op'; }
  return 'staat';
}

// Voeten-IK voor een medespeler (#1350): dezelfde grondvraag als de eigen speler en de voorbijgangers (scene3d.js groundFeet): één hoogte per voet
// op de laag waar de figuur staat. Geeft de grondfunctie (x, z) -> hoogte, of null als er niets te plaatsen valt (geen hoogtekaart, in de lucht,
// zwemmend, zittend, neer) of als de figuur te ver weg is om het te zien. Eén hergebruikte toestand per aanroep van de functie.
export const VOET_IK_AFSTAND = 35;
export function voetGrond(map, f, naarSpeler = 0) {
  if (!map || !map.surfaceAt || !map.elev || !map.elev.has || !f) return null;
  if (f.swimming || f.coopDown || f.coopVoertuig || f.sofaSeat != null || (f.z || 0) > 0.02 || f.ragdoll) return null;
  if (naarSpeler > VOET_IK_AFSTAND) return null;
  const st = { z: f.gz || 0, ribbon: null, kind: 'ground' };
  return (x, y) => map.surfaceAt(x, y, st).z;
}

// Hoogte van het label boven de figuur en tekst/kleur van het label (naam en kleur uit de lijst met spelers).
// (#1474) bij het hoofd: het kaartje (0,45 hoog) begint net boven pet of haar (hoofd op 1,655 m, models3d_people HEAD_Y), niet een halve meter erboven
export const LABEL_Y = 2.1;
export function labelSpec(figuur) {
  const av = figuur && figuur.avatar;
  return { tekst: (av && av.naam) || (figuur && figuur.naam) || '?', kleur: (av && av.kleur) || (figuur && figuur.kleur) || '#ffffff' };
}

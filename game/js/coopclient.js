import { hoofdspeler } from './players.js';
import { inMapWater } from './util.js';
import { waterSurfaceAt } from './waterlevels.js';
import { stepRemoteSwim } from './swimcam.js';
// Samen spelen (#95): de spelerskant in het spel en de vaste personages, voor N spelers.
// Pure functies op een `world`-achtig object (testbaar zonder spel):
// - de eigen speler (plek 0 op de gastheer, de eigen plek op een gast) speelt zijn eigen verhaalrol; de
//   computermetgezel is de andere verhaalrol (cooproles.metgezelVoorSpeler);
// - elke gast is een eigen figuur (coopplayers.js, #502), ook plek 1: geen vaste Tammo/Tessa per plek;
// - op elke client staat het eigen lichaam in hoofdspeler(world) (de camera volgt dat); de anderen zijn
//   world.companion (de gastheer, op een gast) of figuren in world.coopFigures[slot];
// - een client toont de toestand van de host (posities, wanted) en stuurt alleen invoer; geld en spullen blijven eigen.

import { knoppen, wapenNaam, leesAanval, avatarVan } from './coopspeler.js';
import { FLAGS } from './devflags.js';
import { voorspeldeStand, eigenVoertuigStand } from './multiplayervoorspel.js'; // #1697
import { applySitRecord } from './sitspots.js'; // wie op een bankje of stoel zit (#1400)
import { eigenVerhaalrol, andereVerhaalrol } from './cooproles.js';
import { figureOf, figureKey, bodyCharacter, companionHidden, OWN_FIGURE } from './multiplayerfigure.js';

// 'host' = plek 0, 'client' = plek 1 (zoals voor er meer spelers waren), een getal is de plek zelf
export const mySlotOf = (me) => (me === 'host' ? 0 : me === 'client' ? 1 : me | 0);

export function figures(world) { return world.coopFigures || (world.coopFigures = {}); }
export function ensureFigure(world, slot, char, avatar = null) {
  const f = figures(world);
  const geef = () => avatarVan({ ...(char ? { char } : {}), ...(avatar && typeof avatar === 'object' ? avatar : {}) }, slot);
  if (!f[slot]) {
    const av = geef(); // (#455) anderen zie je als hun online-avatar
    f[slot] = { slot, char: av.char, naam: av.naam, kleur: av.kleur, avatar: av, x: 0, y: 0, angle: 0, vx: 0, vy: 0, input: null };
  } else if (char || avatar) {
    // De figuur bestaat al (de gastheer maakt hem bij het binnenkomen, #502): een latere avatar of figuurkeuze van
    // dezelfde speler moet hem alsnog aannemen, anders blijft de eerste standaardnaam staan.
    const av = geef();
    f[slot].char = av.char; f[slot].naam = av.naam; f[slot].kleur = av.kleur; f[slot].avatar = av;
  }
  return f[slot];
}
export function removeFigure(world, slot) { if (world.coopFigures) delete world.coopFigures[slot]; }

// Welk lichaam hoort bij welke plek, gezien vanaf plek `me`?
export function bodyFor(world, me, slot) {
  const mine = mySlotOf(me);
  if (slot === mine) return hoofdspeler(world);
  if (mine >= 1 && slot === 0) return world.companion;       // gasten: Tammo is hun metgezel
  return figures(world)[slot] || null;                       // alle anderen: figuren (ook plek 1 op de gastheer, #502)
}

// Op een gast is world.companion het lichaam van de gastheer (bodyFor). Zoals elke medespeler ziet de gast hem als zijn
// online-avatar (#455: naam, kleur, kleding), niet als de verhaalrol Tammo of Tessa. -> de avatar (avatarVan) of null
// (bij de gastheer zelf, alleen spelen of zonder lijst met spelers: dan is world.companion de computermetgezel).
// Gevonden in twee echte vensters (samen-qa 24-11): de gast zag de gastheer als Tessa, zonder naamlabel.
export function gastheerAvatar(world) {
  if (!world || world.coopRole !== 'client' || !world.companion) return null;
  const r = (world.coopRoster || []).find((x) => x && x.slot === 0);
  return r ? avatarVan(r, 0) : null;
}
// De sleutel waarop scene3d.js het model van world.companion opnieuw bouwt: de verhaalrol, of de avatar van de gastheer.
export function metgezelSleutel(world) {
  const av = gastheerAvatar(world);
  if (av) return figureKey(av); // G48: koos de gastheer Tammo of Tessa, dan is het dat model (met naamlabel)
  return world && world.companion ? world.companion.character || null : null;
}

// ---- G48: elke speler kiest zijn eigen figuur (multiplayerfigure.js)
// Een echte sessie (geen sessie van één, coopsolo.js): alleen dan geldt de figuur uit de spelerslijst.
const inSessie = (world) => !!(world && world.coopNet && !world.coopSolo && !world.coopNet.solo && (world.coopRole === 'host' || world.coopRole === 'client'));
// De eigen plek: 0 bij wie het spel opende, de plek uit het welkom bij een gast.
export function ownSlot(world) {
  if (!world || world.coopRole !== 'client') return 0;
  const s = world.coopNet && world.coopNet.session;
  return s && Number.isInteger(s.slot) ? s.slot : null;
}
const eigenRij = (world) => { const slot = ownSlot(world); return slot == null ? null : (world.coopRoster || []).find((x) => x && x.slot === slot) || null; };
// De eigen figuur in deze sessie, of null buiten een sessie.
export function ownFigure(world) {
  if (!inSessie(world)) return null;
  const r = eigenRij(world);
  return r ? figureOf(r) : null;
}
// Met de eigen figuur tekent scene3d.js je lichaam als je online-avatar (zoals de anderen je zien); anders null (Tammo of Tessa).
export function ownAvatarDraw(world) {
  if (ownFigure(world) !== OWN_FIGURE) return null;
  return avatarVan(eigenRij(world), ownSlot(world));
}
// Is de computermetgezel (de andere verhaalrol op het scherm van wie het spel opende) de figuur van een medespeler? Dan niet tekenen.
export function companionTaken(world) {
  if (!inSessie(world) || world.coopRole === 'client' || !world.companion) return false;
  return companionHidden(world.coopRoster || [], 0, world.companion.character);
}
// Zet het eigen lichaam op de figuur uit de lijst. Tammo of Tessa: het lichaam is die rol en de computermetgezel de ander
// (alleen bij wie het spel opende: op een gast is world.companion de gastheer). De eigen figuur houdt de verhaalrol van de save.
// Geeft de nieuwe figuur als die veranderde, anders null.
export function applyOwnFigure(world) {
  if (!inSessie(world)) return null;
  const r = eigenRij(world), ik = hoofdspeler(world);
  if (!r || !ik) return null;
  const fig = figureOf(r), was = ik.coopFig || null;
  ik.coopFig = fig;
  const rol = bodyCharacter(fig, ik.character);
  if (ik.character !== rol) {
    ik.character = rol;
    if (world.coopRole !== 'client' && world.companion) world.companion.character = andereVerhaalrol(rol);
  }
  return was === fig ? null : fig;
}

// Zet de lichamen op hun eigen verhaalrol (#455): de rol hoort bij de speler, niet
// bij de plek, dus plek 0 en 1 hebben geen vaste Tammo/Tessa meer. De tweede
// verhaalrol is lokaal de metgezel. Extra spelers houden een eigen online-avatar.
// story.js kijkt naar world.coop.fixedChars om de verhaalwissel niet te dubbelen.
export function setFixedCharacters(world, me, char = null) {
  const mine = mySlotOf(me);
  const ik = hoofdspeler(world);               // het eigen lichaam op deze client (#500: één plek, niet vier keer hoofdspeler(world))
  const rol = eigenVerhaalrol(ik);
  if (ik) ik.character = rol;
  if (world.companion) world.companion.character = andereVerhaalrol(rol);
  if (ik) ik.coopChar = avatarVan({ ...(char ? { char } : {}), slot: mine }, mine).char;
  if (world.coop) world.coop.fixedChars = true;
}

// G11: een lokale activiteit van de gast houdt de plek van zijn eigen lichaam vast (activities.js updateActivitiesGast, een halve seconde na de laatste tik)
export const eigenLichaamLokaal = (world) => Number.isFinite(world.coopLichaamLokaal) && world.coopLichaamLokaal > (world.time || 0);

// Toestand van de host op deze wereld zetten. sample = net/session.js ClientSession.world(); roster = lijst met spelers.
export function applyHostState(world, me, sample, roster = null, dt = 0) {
  if (!sample) return 0;
  let n = 0;
  const zitters = []; world.coopZitters = zitters; // wie in een voertuig zit, voor coopzitten3d.js (#434)
  for (const p of sample.players) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
    let b = bodyFor(world, me, p.slot);
    const r = roster && roster.find((x) => x.slot === p.slot);
    if (!b) { b = ensureFigure(world, p.slot, r && r.char, r && r.avatar); }
    // G11 (#1460): zwemt of zweeft de gast in een lokale activiteit (LICHAAM_LOKAAL), dan is de plek van zijn eigen lichaam van zijn eigen scherm
    if ((eigenLichaamLokaal(world) || (b.interiorRoom | 0) > 0) && b === hoofdspeler(world)) { n++; continue; } // (19-12: ook op een verdieping of in een appartement, interiors.js: die ruimte is van de gast zelf)
    // (#455) de online-avatar uit de spelerslijst blijft kloppen, ook als hij pas later binnenkwam
    else if (r && r.avatar && figures(world)[p.slot] === b) { b.avatar = { ...(b.avatar || {}), ...r.avatar }; const av = avatarVan(b, p.slot); b.naam = av.naam; b.kleur = av.kleur; }
    // snelheid uit de verplaatsing, zodat het model loopt (de gast simuleert zelf niets)
    // #1697: het eigen lichaam van een gast te voet rekent zelf vooruit en trekt zacht naar de host (multiplayervoorspel.js); anders de kale snapshot
    const eigen = b === hoofdspeler(world) && world.coopRole === 'client';
    const vv = eigen && (world.coopVoertuigVoorspelAan ?? FLAGS.voertuigvoorspel) ? eigenVoertuigStand(world, p, dt) : null; // #1697: een gast die zelf stuurt tekent zijn voertuig vooruit en trekt het zacht naar de host
    const vs = vv ? { x: vv.x, y: vv.y, angle: vv.angle, vx: Math.cos(vv.angle) * vv.speed, vy: Math.sin(vv.angle) * vv.speed } : eigen ? voorspeldeStand(world, p, dt, { inWater: !p.inVeh && !!world.map && inMapWater(world.map, p.x, p.y) }) : null;
    const vx = vs ? vs.vx : dt > 0 && Number.isFinite(b.x) ? (p.x - b.x) / dt : 0, vy = vs ? vs.vy : dt > 0 && Number.isFinite(b.y) ? (p.y - b.y) / dt : 0;
    const ok = Math.hypot(vx, vy) < 40; // een sprong (teleport) is geen rennen
    if (vs) { b.x = vs.x; b.y = vs.y; b.angle = vs.angle; } else { b.x = p.x; b.y = p.y; b.angle = p.angle; }
    if (b !== hoofdspeler(world)) b.coopVoertuig = !!p.inVeh; // wie in een voertuig zit, tekenen we niet los: coopzitten3d.js zet hem op zijn stoel in het voertuig (#372, #434)
    b.z = !p.inVeh && Number.isFinite(p.z) ? p.z : 0; b.crouching = !!p.crouch && !p.inVeh; // springen en bukken (#434)
    if (b !== hoofdspeler(world) || world.coopRole === 'client') stepRemoteSwim(b, { surface: world.map ? waterSurfaceAt(world.map, p.x, p.y) : null, z: b.z, inWater: !p.inVeh && !!world.map && inMapWater(world.map, p.x, p.y), speed: ok ? Math.hypot(vx, vy) : 0, dt }); // zwemmen: de gastheer ligt op de waterlijn (z), de ontvanger rekent kanteling en zwemstand zelf uit (swimcam.js)
    if (b !== hoofdspeler(world)) b.coopRoom = p.room | 0; // 19-12 (#1556): de verdieping/het appartement van die speler (0: buiten of een gewoon interieur)
    applySitRecord(b, p); // zitten (#1400): het veld `sit` van het snapshot; een oude gastheer stuurt het niet en dan staat iedereen gewoon
    if (b !== hoofdspeler(world)) { // wat de gastheer van JOUW lichaam weet is niet leidend voor je eigen scherm; een ander lichaam wel (#369)
      if (Number.isFinite(p.health)) b.health = Math.max(0, Math.min(255, Math.round(p.health)));
      const neer = !!p.down;
      if (neer && !b.coopDown) b.coopVal = world.time || 0; // net neer: vanaf hier achterover vallen en blijven liggen (zoals coopextra3d.js bij een voetganger)
      b.coopDown = neer;
    }
    if (!p.inVeh && p.vehicle == null) { // wapen en aanval van de gastheer, voor de aanvalshoudingen van het model
      b.coopWapen = wapenNaam(p.weapon | 0);
      const a = leesAanval(p.attack);
      if (a && (!b.coopAanvalActief || b.coopAanvalTeken !== a.teken)) b.coopFx = { type: a.type, swing: a.swing, start: world.time || 0 };
      b.coopAanvalActief = !!a; b.coopAanvalTeken = a ? a.teken : false;
      b.coopUpper = p.ub | 0;   // de bovenlijfactie (zwaaien, dragen, ...); een oudere gastheer stuurt hem niet: dan 0
    }
    if (p.inVeh && p.vehicle != null) zitters.push({ slot: p.slot, char: b.char || b.character || 'tammo', voertuig: p.vehicle, stoel: p.seat | 0, bestuurder: !!p.driver });
    if (b.vx !== undefined) { b.vx = ok ? vx : 0; b.vy = ok ? vy : 0; }
    n++;
  }
  // alleen wanted is gedeeld; het geld, de spullen en de prestaties van de gast blijven zijn eigen
  if (sample.shared) world.wanted = sample.shared.wanted;
  return n;
}

// Invoer van de gast: schermrichting (axis x rechts, y omlaag) en de eigen camerahoek,
// zodat de host de richting in wereldruimte kan bepalen (coopglue.js).
// run: rennen (bit 0); handrem: Spatie (bit 1, voor wie het stuur heeft, #291)
export function makeClientInput(axis, run, camYaw, handrem = false, springen = false, bukken = false, aanval = false, zicht = false) {
  const [x, y] = axis || [0, 0];
  return { mx: x, my: y, buttons: knoppen({ rennen: run, handrem, springen: springen && !handrem, bukken, aanval, zicht }), yaw: Number.isFinite(camYaw) ? camYaw : 0 };
}


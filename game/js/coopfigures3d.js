// Samen spelen (#95): de figuren van de andere spelers in de wereld. Elke figuur is een
// echt persoonsmodel (models3d_people.buildPersonMesh, dezelfde als de NPC's en de
// metgezel) met een eigen kleur en uiterlijk (coopplayers.figuurLook), een naamlabel
// in zijn kleur en de loopanimatie. Wat er wel of niet bestaat komt uit coopfigures.js
// (getest); dit bestand is alleen three.js en is niet in beeld bekeken.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { getScene, getVehicleMesh } from './scene3d.js';
import { syncZitters, aantalZitters } from './coopzitten3d.js';
import { bestuurdersLijst } from './coopbestuur.js';
import { isCinematicActive } from './cinematics.js';
import { buildPersonMesh, animatePersonWalk, plantFeet, setHeldWeapon, applyAttackPose, seatPose, seatedY, TAMMO_APPEARANCE, ANITA_APPEARANCE } from './models3d_people.js';
import { shareFeet } from './gait.js';
import { swimMeshPose } from './swimcam.js';
import { emoteActief } from './multiplayerphrases.js';
import { sameRoom } from './multiplayerroom.js';
import { modularRemoteUpper, modularUpper } from './modularpeople.js';
import { avatarVan, avatarLook, avatarLabel, lookMeshArgs } from './coopspeler.js';
import { figureKey } from './multiplayerfigure.js';
import { ruimMeshOp } from './coopruim.js';
import { hoofdspeler } from './players.js';
import { syncBezig, hasBezigMeshes } from './coopbezig3d.js';
import { planFigures, walkSpeed, remoteAim, voetGrond } from './coopfigures.js';
import { cutsceneSpeelt } from './coopcut.js';
import { makeLabel } from './avatarlabel3d.js';

import { devWarn } from './devwarn.js';
import { knockDown, driveRagdoll } from './ragdoll.js';
import { ligStand } from './coopfigures.js';
const meshes = new Map(); // plek -> { mesh, char, label, prev }

function build(scene, fig) {
  const av = avatarVan(fig, fig.slot); // (#455) de online-avatar; G48: of Tammo of Tessa als de speler die figuur koos
  const look = avatarLook(av);
  const mesh = buildPersonMesh(...lookMeshArgs(look, { tammo: TAMMO_APPEARANCE, anita: ANITA_APPEARANCE }));
  mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const label = makeLabel(avatarLabel(av));
  mesh.add(label);
  scene.add(mesh);
  return { mesh, char: figureKey(av), outfit: av.outfit || null, label, prev: null };
}
function dispose(scene, e) {
  if (e.label) { e.mesh.remove(e.label); ruimMeshOp(null, e.label, { geometrie: false, materiaal: true }); } // het label heeft een eigen kaart en materiaal
  ruimMeshOp(scene, e.mesh);
}

const hasZitters = () => aantalZitters() > 0;
export const hasFigureMeshes = () => meshes.size > 0 || hasZitters() || hasBezigMeshes();

// Elke frame (main.js): maak, verplaats en ruim op volgens world.coopFigures.
export function syncFigures(world, dt) {
  const scene = getScene();
  if (!scene) return;
  // Een scène van de gastheer loopt soms in bedrijven: tussen twee bedrijven is er geen
  // filmpje, maar de andere spelers staan dan nog steeds niet in die scène (#434).
  const filmpje = isCinematicActive() || !!world.cinematicHidePlayers || cutsceneSpeelt(world);
  const mijn = (hoofdspeler(world) || {}).interiorRoom | 0; // de eigen verdieping/het eigen appartement (interiors.js)
  syncBezig(world, dt); // wie hengelt, pannenkoeken bakt of de beiaard speelt, met zijn gereedschap (#429)
  const plan = planFigures([...meshes.keys()], world.coopFigures);
  for (const slot of plan.remove) { dispose(scene, meshes.get(slot)); meshes.delete(slot); }
  for (const f of plan.add) meshes.set(f.slot, build(scene, f));
  for (const f of [...plan.keep, ...plan.add]) {
    let e = meshes.get(f.slot);
    const avatarChar = figureKey(avatarVan(f, f.slot)); // (#455) de avatar bepaalt het model; G48: met de gekozen figuur erin
    if (e.char !== avatarChar || (e.outfit || null) !== (avatarVan(f, f.slot).outfit || null)) { // ander model, of andere kleding (clothing.js, avatar.outfit)
       dispose(scene, e); e = build(scene, f); meshes.set(f.slot, e); }
    const map = world.map;
    if (map && map.elev && map.elev.has && map.groundHeightAt) { try { f.gz = map.groundHeightAt(f.x, f.y, f.gz || 0); } catch (er) { /* hoogte onbekend: vlak */ } }
    e.mesh.visible = !f.coopVoertuig && !filmpje && (f.coopRoom === undefined || sameRoom(f.coopRoom, mijn)); // 19-12: op een andere verdieping of in een ander appartement niet (multiplayerroom.js; zonder code: zoals altijd) // wie meerijdt zit in het voertuig (#372); in een filmpje staan alleen de spelers van de scène in beeld (#376)
    e.label.visible = !f.coopDown; // een liggende figuur draait zijn naamlabel anders plat mee (#369)
    // #1350/#1474: een neergeslagen medespeler valt als lappenpop (ragdoll.js), zoals een voetganger, en niet stijf als een plank.
    // De pop blijft liggen zolang hij neer is (dood-stand: geen eigen opstaan) en lost op zodra het snapshot hem weer rechtop zet.
    const lig = ligStand(f, !!f.coopDown);
    if (lig === 'val') { try { knockDown(f, world, { kind: 'collapse', dead: true }); f.coopPop = true; } catch (er) { devWarn('coopfigures3d', er); } }
    let pop = false; // alleen de pop die we hier zelf maakten: een ragdoll van een gevecht bij de gastheer laten we zoals hij was
    if (f.coopPop && f.ragdoll) { try { pop = driveRagdoll(f, e.mesh, world, dt); } catch (er) { devWarn('coopfigures3d', er); f.ragdoll = null; } }
    if (!f.ragdoll) f.coopPop = false;
    if (pop) { e.mesh.visible = !filmpje; e.prev = { x: f.x, y: f.y }; }
    else if (f.coopDown) { // terugval zonder pop (model zonder bekken, oude rig): achterover vallen en blijven liggen (#369)
      if (f.coopVal == null) f.coopVal = world.time || 0;
      const val = Math.min(1, ((world.time || 0) - f.coopVal) / 0.3);
      e.mesh.position.set(f.x, (f.gz || 0) + 0.14 * val, f.y);
      e.mesh.rotation.set(0, -(f.angle || 0), val * val * Math.PI / 2);
      e.mesh.userData.crouch = false;
      animatePersonWalk(e.mesh, 0, dt);
    } else {
      e.mesh.position.set(f.x, (f.gz || 0) + (f.z || 0), f.y);
      e.mesh.rotation.set(0, -(f.angle || 0), 0); // ook weer rechtop na een val (#369)
      if (f.swimming) { const sp = swimMeshPose(e.mesh.position.y, f.swimTilt || 0, !!e.mesh.userData.qRig, null, f.diveDepth || 0); e.mesh.position.y = sp.y; e.mesh.rotation.z = sp.tilt; } // een zwemmer ligt op de waterlijn, niet onder water (swimcam.js)
      if (e.mesh.userData.qRig) { // de zwemclip van de state-machine (animstate.js: water)
        if (f.swimming) { const qp = e.mesh.userData.qSwimP || (e.mesh.userData.qSwimP = { water: true }); e.mesh.userData.qParams = qp; e.swimSet = true; }
        else if (e.swimSet) { e.mesh.userData.qParams = null; e.swimSet = false; }
      }
      e.mesh.userData.crouch = !!f.crouching; // bukken (#434)
      const ws = walkSpeed(e.prev, f, dt);
      animatePersonWalk(e.mesh, ws, dt);
      const hs = hoofdspeler(world); if (!f.sofaSeat && hs) { const g = voetGrond(map, f, Math.abs(f.x - hs.x) + Math.abs(f.y - hs.y)); if (g) { try { plantFeet(e.mesh, g, 1); } catch (er) { devWarn('coopfigures3d', er); } } } // voeten op een helling of trap (#1350)
      shareFeet(f, e.mesh.userData, world.time || 0); f.footRun = ws > 4.5; // het hielcontact voor sfx/foley.js: je hoort je medespelers lopen (gait.js)
      if (f.sofaSeat != null) { seatPose(e.mesh); e.mesh.position.y = seatedY(e.mesh, (f.gz || 0) + f.sofaSeat); } // een medespeler op een bankje of stoel zit in zijn zit-houding (sitspots.js, #1400)
    }
    if (f.coopWapen !== undefined || f.coopFx) { // het wapen in zijn hand en zijn slag of schot (een gast met een wapen, coopwapen.js, #434)
      try { setHeldWeapon(e.mesh, f.coopWapen || null); if (f.coopWapen || f.coopFx) applyAttackPose(e.mesh, f.coopFx, world.time, remoteAim(f)); } catch (er) { /* zonder wapen */ }
    }
    if (f.coopUpper !== undefined && e.mesh.userData.qRig) { try { modularRemoteUpper(e.mesh, f.coopUpper | 0); } catch (er) { /* zonder bovenlijflaag */ devWarn('coopfigures3d', er); } }   // zwaaien, dragen, ...: de bovenlijfactie van de ander (Samen spelen, bovenlijflagen)
    { const em = world.coopEmotes && world.coopEmotes[f.slot]; if (em && e.mesh.userData.qRig && emoteActief(em, Number.isFinite(world.time) ? world.time : Date.now() / 1000)) { try { modularUpper(e.mesh, em.gebaar, 0.3); } catch (er) { devWarn('coopfigures3d', er); } } }   // een emote van de ander (zwaaien, Moi): het gebaar loopt even
    e.prev = { x: f.x, y: f.y };
  }
  // bij de gastheer: de extra spelers in zijn voertuig zitten op hun stoel in zijn model (bij een gast doet coopentities3d.js dit voor iedereen, #434)
  if (world.coopRole !== 'client') {
    const lijst = Object.values(world.coopFigures || {}).filter((f) => f && f.inVeh && !f.inVeh.isBalloon && f.stoel != null && f.char && !f.coopBestuurt).map((f) => ({ slot: f.slot, char: avatarVan(f, f.slot).char, voertuig: f.inVeh, stoel: f.stoel })).concat(bestuurdersLijst(world)); // plus de gasten die zelf een voertuig besturen (#434)
    const opener = hoofdspeler(world); // #1565: de opener als passagier bij een gast (meerijhost.js)
    if (opener && opener.inVeh) lijst.push({ slot: 0, char: opener.character || 'tammo', voertuig: opener.inVeh, stoel: opener.stoel });
    if (lijst.length || hasZitters()) syncZitters(filmpje ? [] : lijst, (v) => { const mesh = getVehicleMesh(v.id); return mesh ? { mesh, v } : null; }, filmpje ? null : world);
  }
}


// Vaste groepen buiten de matrixwandeling (v077, #1460, opdracht B1 punt 2): three.js loopt elk frame door elke knoop van de scène
// (updateMatrixWorld: ~9500 knopen, ~7,6 ms). Een groep bovenin de scène die niet beweegt (een gebouw, een stuk weg, een waterpoel, een
// geparkeerde auto, een rij straatmeubilair, de rekwisieten van een station) heeft elk frame dezelfde matrices. Zo'n groep houdt zijn
// matrixWorldAutoUpdate op false: three slaat hem en zijn hele boom over (net als skipHiddenMatrixWalk bij verborgen groepen).
//
// Veiligheid (het beeld blijft gelijk):
//  - een groep wordt pas vastgehouden als hij stil is: een benoemde soort waarvan alle knopen al bevroren zijn (freezeStatic), of een
//    losse groep/voertuig waarvan de lokale transformaties van de hele boom bij drie metingen (HOLD_EVERY frames uit elkaar) gelijk waren;
//  - bij het vasthouden rekenen we de wereldmatrices één keer door (updateMatrixWorld(true)), dus ook een groep die nog nooit liep is goed;
//  - de eigen transformatie van de groep (positie, rotatie, schaal) en het aantal kinderen worden elk frame vergeleken: een verplaatste
//    auto of een verwijderd kind laat de groep direct los (zelfde frame, nog vóór de wandeling);
//  - veranderingen diep in de boom (een wiel dat gaat draaien, een deur) worden elke RECHECK_EVERY frames gezien; tot dan staat die
//    boom een kort ogenblik stil. Wat zichtbaarheid of materiaal wisselt, raakt de matrices niet en wordt niet gevolgd;
//  - nooit vastgehouden: lichten, camera's, skinned meshes en botten (die hebben holdSkeleton), groepen met een eigen onBeforeRender,
//    en wat `userData.noHold` of `userData.shadowCasters` heeft (de schaduwtrucs lezen matrices);
//  - ?perfoff=standvast zet alles uit (de oude wandeling), voor de A/B-meting.
//
// Stille wortel (v077, #1460, tweede ronde): three geeft `force` door aan alle kinderen zodra een groep zijn eigen matrix bijwerkt
// (matrixAutoUpdate), dus een groep die zelf niet beweegt maar bewegende of verborgen kinderen heeft (de eierballen, de flavour-props, de
// rekwisieten van trailer en benchmark) liet elk frame zijn hele boom doorrekenen, ook wat verborgen is of al vaststond (de vlag van
// skipHiddenMatrixWalk op een verborgen kind deed dan niets). Een groep waarvan de eigen transformatie en het aantal kinderen bij
// STILL_NEED metingen gelijk bleven, zet zijn matrixAutoUpdate uit: zijn kinderen rekenen zichzelf nog door (een bewegend kind blijft
// bewegen), maar zonder force slaat three de verborgen takken over (alleen bomen waarin alles zijn eigen matrix bijwerkt, zie allAuto). Elke frame (ook verborgen) wordt de eigen transformatie
// vergeleken; verandert er iets (een verplaatsing, een kind erbij of eraf), dan gaat matrixAutoUpdate in dezelfde frame vóór de wandeling
// weer aan. Nooit voor actoren (voertuigen, mensen, dieren: userData.wheels of cullKind van cull3d.js; die worden vóór de wandeling al
// doorgerekend, wielinstancing), lichten, camera's, groepen met een eigen onBeforeRender of noHold. ?perfoff=stilwortel zet alleen dit uit.
//
// Samen spelen: alleen beeld, lokaal per speler. Medespelerfiguren en gastvoertuigen bewegen elk frame (hun eigen transformatie wisselt),
// dus ze worden nooit vastgehouden zolang ze rijden of lopen; staan ze stil, dan zijn ze net zo goed vast als een geparkeerde auto.

import { perfOff } from '../devflags.js';

const HOLD_EVERY = 30; // frames tussen twee metingen van een nog niet vastgehouden groep
const HOLD_NEED = 2; // zoveel gelijke metingen na de eerste: dus drie metingen gelijk
const RECHECK_EVERY = 24; // frames tussen twee controles van de boom van een vastgehouden groep
const INELIGIBLE_EVERY = 240; // een groep die niet kan, kijken we zelden opnieuw
const BUDGET_MS = 0.6; // metingen per frame
const STILL_NEED = 4; // gelijke metingen van de eigen transformatie voor een stille wortel
const FROZEN_KINDS = new Set(['building', 'landmark', 'road', 'water']);

let frame = 0;
const stats = { held: 0, holds: 0, thaws: 0, measured: 0, skippedMs: 0, still: 0, stills: 0, unstills: 0 };

function badKind(o) {
  return o.isLight || o.isCamera || o.isSkinnedMesh || o.isBone;
}
// Kan deze boom veilig stilstaan? top: de groep zelf (daar gelden extra regels).
function eligible(o, top) {
  if (badKind(o)) return false;
  if (Object.prototype.hasOwnProperty.call(o, 'onBeforeRender')) return false;
  if (o.userData && (o.userData.noHold || (top && o.userData.shadowCasters !== undefined))) return false;
  const ks = o.children;
  for (let i = 0; i < ks.length; i++) if (!eligible(ks[i], false)) return false;
  return true;
}
// Zijn alle knopen al bevroren (matrixAutoUpdate false)? Dan staat de boom vast tot iemand hem expliciet aanpast.
function allFrozen(o) {
  if (o.matrixAutoUpdate) return false;
  const ks = o.children;
  for (let i = 0; i < ks.length; i++) if (!allFrozen(ks[i])) return false;
  return true;
}
// Een getal dat verandert als een lokale transformatie of het aantal kinderen in de boom verandert (zichtbaarheid telt niet mee).
function stampOf(o) {
  const p = o.position, q = o.quaternion, c = o.scale;
  let s = o.children.length * 1.37 + p.x * 1.1 + p.y * 1.3 + p.z * 1.7 + q.x * 2.1 + q.y * 2.3 + q.z * 2.9 + q.w * 3.1 + c.x * 0.7 + c.y * 0.9 + c.z * 1.1;
  const ks = o.children;
  for (let i = 0; i < ks.length; i++) s += stampOf(ks[i]) * 0.5;
  return s;
}
function newRec(i) {
  return { held: false, stable: 0, stamp: NaN, next: frame + (i % HOLD_EVERY), n: -1, t: new Float64Array(10), frozenKind: false, still: false, ownStable: 0, sn: -1, st: new Float64Array(10) };
}
// de eigen transformatie van een stille wortel (los van die van het vasthouden)
function snapOwn(r, o) {
  const t = r.st, p = o.position, q = o.quaternion, c = o.scale;
  t[0] = p.x; t[1] = p.y; t[2] = p.z; t[3] = q.x; t[4] = q.y; t[5] = q.z; t[6] = q.w; t[7] = c.x; t[8] = c.y; t[9] = c.z;
  r.sn = o.children.length;
}
function snapSame(r, o) {
  const t = r.st, p = o.position, q = o.quaternion, c = o.scale;
  return o.children.length === r.sn && t[0] === p.x && t[1] === p.y && t[2] === p.z && t[3] === q.x && t[4] === q.y && t[5] === q.z && t[6] === q.w && t[7] === c.x && t[8] === c.y && t[9] === c.z;
}
// Alleen een boom waarin alles zijn eigen matrix bijwerkt: dan rekent elk bezocht kind zichzelf door en is er niets dat alleen dankzij
// force klopte (een vaste knoop die later onder een vaste ouder wordt gehangen, de armatuur van een modulaire mens). Wat de wortel nog
// spaart, zijn de verborgen kinderen (skipHiddenMatrixWalk zet hun vlag uit, en zonder force telt die nu wel).
function allAuto(o) {
  const ks = o.children;
  for (let i = 0; i < ks.length; i++) if (!ks[i].matrixAutoUpdate || !allAuto(ks[i])) return false;
  return true;
}
function stillOk(o) {
  if (!o.matrixAutoUpdate || !o.children.length || badKind(o) || Object.prototype.hasOwnProperty.call(o, 'onBeforeRender')) return false;
  const u = o.userData;
  if (u && (u.noHold || u.wheels || u.cullKind !== undefined || u.shadowCasters !== undefined)) return false;
  return allAuto(o);
}
function makeStill(r, o) {
  o.updateMatrixWorld(true); // één keer alles: ook een verborgen kind staat nu goed
  r.still = true; stats.still++; stats.stills++;
}
function unstill(r) {
  r.still = false; r.ownStable = 0; r.sn = -1; stats.still--; stats.unstills++;
}
// De vlag staat alleen uit tijdens de wandeling van de render: buiten de render is de wortel een gewone groep (wie hem verhangt, verplaatst
// of zelf doorrekent, merkt niets). updateStaticHold zet hem uit, endStaticHoldWalk na de render weer aan.
const flipped = [];
export function endStaticHoldWalk() {
  for (let i = 0; i < flipped.length; i++) flipped[i].matrixAutoUpdate = true;
  flipped.length = 0;
}
function saveOwn(r, o) {
  const t = r.t, p = o.position, q = o.quaternion, c = o.scale;
  t[0] = p.x; t[1] = p.y; t[2] = p.z; t[3] = q.x; t[4] = q.y; t[5] = q.z; t[6] = q.w; t[7] = c.x; t[8] = c.y; t[9] = c.z;
  r.n = o.children.length;
}
function ownSame(r, o) {
  const t = r.t, p = o.position, q = o.quaternion, c = o.scale;
  return o.children.length === r.n && t[0] === p.x && t[1] === p.y && t[2] === p.z && t[3] === q.x && t[4] === q.y && t[5] === q.z && t[6] === q.w && t[7] === c.x && t[8] === c.y && t[9] === c.z;
}
function release(r) {
  if (r.held) { r.held = false; stats.held--; stats.thaws++; }
  r.stable = 0; r.stamp = NaN; r.next = frame + HOLD_EVERY;
}
function hold(r, o) {
  o.updateMatrixWorld(true); // één keer rekenen: ook een groep die nog nooit liep of verborgen was, staat nu goed
  saveOwn(r, o);
  r.held = true; r.stamp = stampOf(o); r.next = frame + RECHECK_EVERY;
  stats.held++; stats.holds++;
}

// Eén keer per frame vóór de wandeling (scene3d.js skipHiddenMatrixWalk). kids = scene.children. Geeft niets terug: lees isStaticHeld(kind).
export function updateStaticHold(kids) {
  frame++;
  endStaticHoldWalk(); // een frame zonder render (laadscherm) liet de vlag nog uit staan
  if (perfOff('standvast')) { if (stats.held || stats.still) releaseAll(kids); return; }
  const stillOff = perfOff('stilwortel');
  const deadline = performance.now() + BUDGET_MS;
  let tick = 0, over = false;
  for (let i = 0; i < kids.length; i++) {
    const o = kids[i];
    if (o.isLight || o.isCamera) continue;
    let r = o._sh;
    if (r === undefined) r = o._sh = newRec(i);
    // een stille wortel die toch verschuift, een kind krijgt of verliest, zelf bevroren werd (of A/B uit): los, vóór de wandeling
    if (r.still && (stillOff || !o.matrixAutoUpdate || !snapSame(r, o))) unstill(r);
    if (r.still && o.visible) { o.matrixAutoUpdate = false; flipped.push(o); } // alleen voor deze wandeling
    if (r.held) {
      if (!ownSame(r, o)) { release(r); continue; }
      if (frame >= r.next) {
        r.next = frame + RECHECK_EVERY;
        if (stampOf(o) !== r.stamp) release(r);
      }
      continue;
    }
    if (over || frame < r.next || !o.visible) continue; // de eigen-controle van vastgehouden groepen hierboven loopt altijd door
    if ((++tick & 7) === 0 && performance.now() > deadline) { stats.skippedMs++; over = true; continue; }
    stats.measured++;
    if (!r.still && !stillOff && stillOk(o)) {
      if (snapSame(r, o)) { if (++r.ownStable >= STILL_NEED) makeStill(r, o); } else { snapOwn(r, o); r.ownStable = 0; }
    }
    if (!o.children.length || !eligible(o, true)) { r.stable = 0; r.stamp = NaN; r.next = frame + INELIGIBLE_EVERY; continue; }
    if (FROZEN_KINDS.has(o.name) && allFrozen(o)) { hold(r, o); continue; } // al bevroren door freezeStatic: één meting is genoeg
    const st = stampOf(o);
    r.stable = st === r.stamp ? r.stable + 1 : 0;
    r.stamp = st;
    r.next = frame + HOLD_EVERY;
    if (r.stable >= HOLD_NEED) hold(r, o);
  }
}
function releaseAll(kids) {
  for (let i = 0; i < kids.length; i++) { const r = kids[i]._sh; if (r !== undefined) { if (r.held) { r.held = false; } if (r.still) unstill(r); r.stable = 0; r.stamp = NaN; } }
  stats.held = 0; stats.still = 0;
}
export const isStaticHeld = (o) => o._sh !== undefined && o._sh.held;
export const staticHoldStats = () => ({ ...stats });
// Tests: de teller terug naar nul.
export function resetStaticHold() { frame = 0; stats.held = stats.holds = stats.thaws = stats.measured = stats.skippedMs = stats.still = stats.stills = stats.unstills = 0; }
export const isStillRoot = (o) => o._sh !== undefined && o._sh.still;

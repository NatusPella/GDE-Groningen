import { hoofdspeler } from './players.js';
import { bestuurInvoer } from './coopgast.js';
// Arcade-vliegtuig aan de wereld (#15): de eigen "Kist Kees" op een grasbaan bij
// het kleine vliegveld van Eelde, naast de helikopter (heliflight.js) maar met het
// vastevleugelmodel van arcadeplane.js. De pure kant (toetsen, baan, status) staat
// in planecontrol.js en heeft tests; dit bestand is de lijm met Vehicle, scene en
// HUD en is nog niet in beeld bekeken. Meldt zich in main.js als activiteitenkind.
// Sinds #492 staan ook de gemeten velden uit game/vliegplekken.json in de wereld als
// echte banen (w.planeVelden): de vluchtdienst vliegt van veld naar veld en een landing
// op een tweede veld is geen crash.

import { Vehicle } from './vehicle.js';
import { isInWater } from './util.js';
import { getVehicleMesh } from './models3d_vehicles.js';
import { levelShadow } from './shadowlevel.js';
import { attachPlane, flyPlaneVehicle, idlePlane, makeStrip, planeStatus } from './planecontrol.js';
import { veldBaan, PLANE } from './arcadeplane.js';
import { gradeLanding, landingKaart, landingRegel, landingRecordId, terugblikPose, TERUGBLIK_DUUR } from './landinggrade.js';
import { showCard as toonKaart } from './hudcards.js';
import { recordChallengeResult, recordUnique } from './achievements.js';
import { gehaaldeUitdagingen, uitdagingRegel } from './landingchallenges.js';
import { startCameraTake, stopCameraTake, cameraTakeActive } from './cinematics.js';
import { DEALER, EELDE_STRIP } from './planeclear.js';
import { instrumentData, maakPaneel, zomerWind, windRichting, UITLEG_INSTAPPEN, UITLEG_ONTSPANNEN } from './instrumenten.js';
import { getDifficultyLevel } from './difficulty.js';
import { fetchJsonCached } from './jsoncache.js';
import { GLIDER, GLIDER_MODEL, GLIDER_NAAM, GLIDER_TIP, gliderMelding, maakGliderStaat } from './glider.js'; // het zweefvliegtuig (#1693)
import { today as kalenderDag } from './calendarday.js';
import { veldSleutel, papiStand, maakAanvlucht, aanvluchtStap, aanvluchtRegel } from './airfield.js';
import { assistFor, landingGuide, cockpitData, makeTutorial, stepTutorial, TUTORIAL_SKIP, TUTORIAL_ID } from './planeassist.js';
import { maakCockpit } from './planecockpit.js';
import { physicalKey, keyName, tokenKey } from './controls.js';
import { getSettings } from './settings.js';
import { planeSurfaceFn, planeEdgeStep } from './planebounds.js'; // daken en kaartrand in vrije vlucht (kwaliteitsronde 0.70, S11)
import { provinceMapBounds } from './provincemap.js';

// De uitleg-staat van de eerste vlucht (contexthints.js) wordt lui geladen: dat bestand haalt via prompts.js deze module binnen (cyclus).
let contextHints = null;
import('./contexthints.js').then((m) => { contextHints = m; }, () => { /* geen gezien-lijst: geen uitleg */ });

export const PLANE_MODEL = { name: 'plane', len: 8, wid: 10.6, maxSpeed: 70, accel: 14, brake: 10, turnRate: 1, color: '#e9e4d3' };
const RESPAWN_AT_M = 900;   // #856: binnen deze afstand van Eelde zet de attractie de Kist terug
// #856: findStrip has no data around Eelde at start-up and picks the first flat candidate; once
// the airport buildings are streamed in it rejects every candidate. That first candidate is the
// grass strip the attraction has always used, so keep it as a fallback instead of having no Kist
// at all. Its centre line is clear; the plane starts 30 m along it, between the buildings.

let strip = null;
let plane = null;
let aanvlucht = null;   // het volgen van het PAPI-pad op weg naar de baan (airfield.js), voor de landingskaart
let zweef = null;     // het zweefvliegtuig op Neerwold (glider.js)
let zweefMeldAt = -Infinity, zweefCheckAt = -Infinity;
let hud = null;
let cockpit = null;
let tutorial = null;   // de uitleg van drie stappen, alleen bij de eerste vlucht
let bumpAt = -Infinity;
let plekken = null;   // de gemeten velden (game/vliegplekken.json), voor de vluchtdienst (#492)
let msgAt = -Infinity;
let uitgelegd = null;
let vlagVanMij = false;   // heeft deze module world.noLookBack gezet (Q is in de kist het roer)
let missingSince = -Infinity;   // #856: laatste controle of de Kist nog in de wereld staat

const groundOf = (map) => (x, y) => (map.groundHeightAt ? map.groundHeightAt(x, y, 0) : 0);

// Een vrije, vlakke strook zoeken rond de dealer: geen gebouwen, weinig hoogteverschil.
function findStrip(map, from = DEALER, length = 520) {
  const gh = groundOf(map);
  let best = null;
  for (let h = 0; h < 16; h++) {
    const heading = (h / 16) * Math.PI * 2;
    for (const off of [70, 110, 160]) {
      const cand = makeStrip({ x: from.x + Math.cos(heading + 1.2) * off, y: from.y + Math.sin(heading + 1.2) * off, heading, length });
      let bad = 0, lo = Infinity, hi = -Infinity;
      for (let a = 0; a <= length; a += 20) {
        for (const across of [-14, 0, 14]) {
          const p = cand.point(a, across);
          if (map.buildingsNear && map.buildingsNear(p.x, p.y, 8).length) bad++;
          if (isInWater(map, p.x, p.y)) bad += 2;
          const g = gh(p.x, p.y);
          lo = Math.min(lo, g); hi = Math.max(hi, g);
        }
      }
      const score = bad * 100 + (hi - lo);
      if (!best || score < best.score) best = { strip: cand, score, bad };
    }
  }
  return best && best.bad === 0 ? best.strip : null;
}

// De velden voor de dienst (#492): Eelde als thuisveld en de gemeten velden uit
// game/vliegplekken.json, elk met een echte baan. De eigen strip komt uit findStrip; de velden
// uit het bestand zijn het midden van hun baan (zo meet scripts/world/vliegplekken.mjs ze).
function veldenVan() {
  const uit = [];
  if (strip) {
    const m = strip.point(strip.length / 2);
    uit.push({ id: 'eelde', naam: 'Eelde', x: m.x, y: m.y, heading: strip.heading, lengte: strip.length, breedte: strip.width, strip, thuis: true });
  }
  for (const v of plekken || []) {
    const baan = veldBaan(v);
    if (!baan) continue;
    uit.push({ id: v.id || `veld-${uit.length + 1}`, naam: v.naam || 'Veld', x: v.x, y: v.y, heading: baan.heading, lengte: baan.length, breedte: baan.width, strip: baan });
  }
  return uit;
}

/** The fields of a list of places (vliegplekken.json), for the Godot baker. */
export function airfieldsFrom(rows) {
  const kept = plekken;
  plekken = rows;
  const out = veldenVan();
  plekken = kept;
  return out;
}

function laadPlekken(w) {
  if (plekken) { w.planeVelden = veldenVan(); return; }
  if (typeof fetch === 'undefined' || typeof location === 'undefined') return;
  fetchJsonCached('vliegplekken.json')
    .then((j) => {
      if (!j || j.v !== 1 || !Array.isArray(j.velden)) return;
      plekken = j.velden;
      w.planeVelden = veldenVan();
    })
    .catch(() => {});
}

// The strip of Eelde: found on the streamed map, or the fixed first candidate when the tiles
// around the airport are not there (yet) or are too built up for findStrip.
function ensureStrip(w) {
  if (!strip) strip = findStrip(w.map) || EELDE_STRIP;
  return strip;
}

// Put a Kist on the strip. Once at start-up; if the plane goes missing later (the traffic
// cull used to remove it while the player was far away, #856), updatePlanes puts it back as
// soon as the player is near Eelde again.
function spawnPlane(w) {
  if (!ensureStrip(w)) return null;
  const gh = groundOf(w.map);
  const at = strip.point(30);
  const v = new Vehicle(at.x, at.y, strip.heading, { ...PLANE_MODEL });
  v.isPlane = true;
  v.playerOwned = true;
  attachPlane(v, at.x, at.y, gh(at.x, at.y), strip.heading);
  v.name = 'Kist Kees';
  w.vehicles.push(v);
  plane = v;
  w.planeStrip = strip;
  return v;
}

// Het zweefvliegtuig staat bij het zweefveld (Neerwold): dichtbij de speler wordt het neergezet, ver weg weer opgeruimd door de wereld.
const ZWEEF_VELD = 'neerwold', ZWEEF_NABIJ_M = 1800;
const zweefVeld = (w) => (w.planeVelden || []).find((f) => f.strip && veldSleutel(f) === ZWEEF_VELD) || null;
function spawnGlider(w) {
  const veld = zweefVeld(w);
  if (!veld) return null;
  const gh = groundOf(w.map), at = veld.strip.point(24);
  const v = new Vehicle(at.x, at.y, veld.strip.heading, { ...GLIDER_MODEL });
  v.isPlane = true; v.isGlider = true; v.playerOwned = true;
  attachPlane(v, at.x, at.y, gh(at.x, at.y), veld.strip.heading);
  maakGliderStaat(v.plane);
  v.name = GLIDER_NAAM;
  w.vehicles.push(v);
  zweef = v;
  return v;
}
// De thermiek hangt aan het uur van de dag en de speldag (thermiek.js): voor elke speler hetzelfde.
const gliderCtx = (w) => ({ uur: (((w.clock ?? 12) % 24) + 24) % 24, dag: kalenderDag(w) });

function initPlanes(w) {
  strip = findStrip(w.map) || EELDE_STRIP;
  spawnPlane(w);
  w.planeVelden = veldenVan();
  laadPlekken(w);
}

// De baan onder dit punt: de strip van de eigen Kist (of van een vliegschoolles, die zet
// w.planeStrip tijdelijk) en de banen van de gemeten velden (#492). Buiten die banen is de
// grond geen landingsbaan.
function opBaan(w, x, y, v) {
  // een lesvliegtuig draagt zijn eigen baan (v.lesStrip, null = geen baan): twee lessen tegelijk delen geen w.planeStrip (#1607, audit B7)
  const eigen = v && v.lesStrip !== undefined ? v.lesStrip : w.planeStrip;
  if (eigen === null) return false; // een les zonder baan (ringen, slalom): de grond is geen landing
  if (eigen && eigen.contains(x, y)) return true;
  for (const f of w.planeVelden || []) if (f.strip && f.strip.contains(x, y)) return true;
  return false;
}

// De wind van dit moment (zomerbries). In de lessen van de vliegschool staat hij zachter, zodat smalle openingen te halen blijven.
export function windNu(w, v) {
  const k = v && v.schoolKist ? 0.4 : 1;
  const wd = zomerWind(w.time || 0, windRichting(w));
  return { x: wd.x * k, y: wd.y * k, speed: wd.speed * k, dir: wd.dir };
}

// De ontspannen modus (hulp) geldt voor Ontspannen en Standaard, niet voor Uitdagend (Pittig) en niet voor de schoolkist van de
// vliegschool: die lessen zijn op de gevorderde besturing afgesteld. Op de host bepaalt zijn stand het voor elke speler (de kist is van de wereld).
export const assistVoor = (v) => assistFor(v, getDifficultyLevel(), getSettings().vliegstand);

// De strips waar een landing telt: de eigen strip en de gemeten velden (opBaan).
const strips = (w) => [w.planeStrip, ...(w.planeVelden || []).map((f) => f.strip)].filter(Boolean);

function updateTutorial(mine, w, dt) {
  const nodig = !!contextHints && contextHints.widgetUitlegNodig(TUTORIAL_ID);
  if (!nodig) return '';
  if (!tutorial) tutorial = makeTutorial();
  const skip = !!(w.input && w.input.isDown && w.input.isDown(TUTORIAL_SKIP));
  const r = stepTutorial(tutorial, mine.plane, dt, { skip });
  if (r.finished) { contextHints.widgetUitlegKlaar(TUTORIAL_ID); tutorial = null; }
  return r.text;
}

function showCard(mine, w, dt = 0) {
  if (typeof document !== 'undefined') {
    document.body.classList.toggle('plane-flying', !!mine);
    document.body.classList.toggle('plane-relaxed', !!mine && assistVoor(mine));
  }
  if (!mine) return;
  if (assistVoor(mine)) {
    if (!cockpit) cockpit = maakCockpit(undefined, { naam: (k) => keyName(physicalKey(getSettings().keyBinds || {}, tokenKey(k), 'aircraft')) });
    if (!cockpit) return;
    const p = mine.plane;
    if (p.bump) bumpAt = w.time || 0;
    const wind = windNu(w, mine);
    const guide = landingGuide(p, mine.groundZ ?? 0, strips(w));
    cockpit.zet(cockpitData(mine, { guide, uitleg: updateTutorial(mine, w, dt), bump: (w.time || 0) - bumpAt < 3, wind }));
    return;
  }
  if (!hud) hud = maakPaneel();
  if (!hud) return;
  hud.zet(instrumentData(mine, windNu(w, mine)), planeStatus(mine).state, mine.schoolKist ? 'Schoolkist' : 'Kist Kees');
}

// #852: the blob shadow is a child of the mesh, so it rose to flight level and tilted with the
// plane. The heli already flattens it on the ground and lets it fade with height (heliflight.js
// + shadowlevel.js); a plane does the same here. `groundZ` is the ground under the plane now,
// not the take-off field, so a shadow stays on the ground over hills too.
export function updatePlaneShadow(mesh, v, groundZ) {
  const sh = mesh && mesh.userData && mesh.userData.shadow;
  if (!sh || !v) return null;
  const alt = Math.max(0, (v.z || 0) - (Number.isFinite(groundZ) ? groundZ : 0));
  levelShadow(sh, mesh, alt - 0.03);
  const k = Math.max(0, Math.min(1, 1 - alt / 60));
  sh.visible = k > 0.05;
  const f = 1 + (1 - k) * 0.4;   // farther away: a larger, vaguer patch
  const len = (v.model && v.model.len) || PLANE_MODEL.len;
  const wid = (v.model && v.model.wid) || PLANE_MODEL.wid;
  sh.scale.set(len * 1.12 * f, 1, wid * 1.3 * f);
  return sh;
}

// De landingskaart (golf 4, g4): het cijfer van de landing op een baan, met het record van dat veld en een korte terugblik van opzij.
// De lessen van de vliegschool hebben hun eigen medaille (schoolKist), een landing naast een baan geeft geen kaart.
function landingBeoordeel(w, v) {
  const p = v.plane;
  const veld = (w.planeVelden || []).find((f) => f.strip && f.strip.contains(p.x, p.y));
  if (!veld || !p.landData || v.schoolKist) return null;
  const cijfer = gradeLanding({ ...p.landData, stall: v.isGlider ? GLIDER.stall : PLANE.stall, strip: veld.strip, x: p.x, y: p.y });
  return cijfer ? { veld, cijfer } : null;
}

let terugblik = null;   // { t, touch, v, heading } zolang de terugblik loopt
function landingKaartToon(w, v) {
  const r = landingBeoordeel(w, v);
  if (!r) return false;
  const rec = recordChallengeResult(w, landingRecordId(r.veld.id), { value: r.cijfer.cijfer, medal: r.cijfer.medaille });
  const gehaald = gehaaldeUitdagingen(r.cijfer);
  const nieuw = gehaald.filter((id) => recordUnique(w, 'landingUitdaging', id)); // per speler onthouden (#1635)
  const kaart = landingKaart(r.cijfer, r.veld.naam, rec, [uitdagingRegel(gehaald, nieuw), aanvluchtRegel(aanvlucht)].filter(Boolean).join(' '));
  if (!kaart) return false;
  toonKaart(w, { kind: r.cijfer.medaille ? 'prestatie' : 'tip', kicker: kaart.kicker, title: kaart.title, body: kaart.body, duration: 6, key: 'landing', voice: false });
  if (!terugblik && !r.cijfer.hard && !cameraTakeActive()) {
    const p = v.plane;
    const touch = { x: p.x, y: p.y, z: v.groundZ ?? p.z };
    if (startCameraTake('landing', (t) => terugblikPose(touch, { x: v.x, y: v.y, z: v.z ?? p.z }, p.heading, t), { letterbox: false })) terugblik = { t: 0 };
  }
  return true;
}
function terugblikTik(w, dt, pv) {
  if (!terugblik) return;
  terugblik.t += dt;
  if (terugblik.t >= TERUGBLIK_DUUR || !pv || !pv.isPlane) { stopCameraTake('landing'); terugblik = null; }
}

function updatePlanes(dt, w) {
  if (!dt) return;
  const gh = groundOf(w.map);
  const pv = hoofdspeler(w).inVehicle;
  for (const v of w.vehicles) {
    if (!v.isPlane) continue;
    if (v !== pv) idlePlane(v, dt, gh);
    if (v.isGlider) v.gliderCtx = gliderCtx(w);
    const mesh = getVehicleMesh(v.id);
    if (mesh) {
      if (mesh.userData.prop) mesh.userData.prop.rotation.x += dt * (6 + 60 * (v.throttle || 0)) * (v.wrecked ? 0 : 1);
      updatePlaneShadow(mesh, v, gh(v.x, v.y));
    }
  }
  // #856: if the Kist is no longer in the world (culled while the player was far away, or a
  // first findStrip that ran before the tiles were there), put it back near Eelde.
  if ((!plane || !w.vehicles.includes(plane)) && (w.time || 0) - missingSince > 1.5) {
    missingSince = w.time || 0;
    const p = hoofdspeler(w);
    if (p && Math.hypot(p.x - DEALER.x, p.y - DEALER.y) < RESPAWN_AT_M) {
      const v = spawnPlane(w);
      if (v) w.planeVelden = veldenVan();
    }
  }
  // het zweefvliegtuig bij Neerwold: neerzetten zodra de speler in de buurt is
  if ((!zweef || !w.vehicles.includes(zweef)) && (w.time || 0) - zweefCheckAt > 2) {
    zweefCheckAt = w.time || 0;
    const veld = zweefVeld(w), p = hoofdspeler(w);
    if (veld && p && Math.hypot(p.x - veld.x, p.y - veld.y) < ZWEEF_NABIJ_M) spawnGlider(w);
  }
  if (pv && pv.isGlider && pv.plane && (w.time || 0) - zweefMeldAt > 3) { // variometer en de dichtstbijzijnde thermiekbel
    zweefMeldAt = w.time || 0;
    const t = gliderMelding(pv.plane, { ...gliderCtx(w), grond: pv.groundZ ?? 0 });
    if (t) w.addMessage(t, 3.2, { key: 'glider-vario', exact: true });
  }
  // de aanvlucht: hoe goed volg je het PAPI-pad naar een baan (tot de landing); na het opstijgen begint een nieuwe
  if (pv && pv.isPlane && pv.plane) {
    const p = pv.plane;
    if (p.onGround && !p.landing) aanvlucht = null;
    else if (!p.onGround) {
      for (const s of strips(w)) {
        const st = papiStand(s, p.x, p.y, p.z - (s.point(s.length * 0.12) ? groundOf(w.map)(s.point(s.length * 0.12).x, s.point(s.length * 0.12).y) : 0));
        if (st) { aanvlucht = aanvlucht || maakAanvlucht(); aanvluchtStap(aanvlucht, st, dt); break; }
      }
    }
  } else aanvlucht = null;
  if (pv && pv.isPlane && pv.plane && pv.plane.landing && w.time - msgAt > 3) {
    msgAt = w.time;
    if (!landingKaartToon(w, pv)) w.addMessage(pv.plane.landing === 'zacht' ? 'Zachte landing!' : 'Harde landing, maar heel', 3, { kind: 'tip' });
  }
  terugblikTik(w, dt, pv);
  // een gast die de Kist van de host bestuurt: het cijfer als korte melding (zijn record blijft bij de host staan)
  for (const v of w.vehicles) {
    if (!v.isPlane || v === pv || !v.plane || !v.plane.landing || !(v.coopBestuurder > 0) || !w.coopMeld || (w.time - (v._landMeldAt || -9)) < 3) continue;
    v._landMeldAt = w.time;
    const r = landingBeoordeel(w, v);
    if (r) w.coopMeld(v.coopBestuurder, landingRegel(r.cijfer));
  }
  // uitleg bij het instappen: een keer per sessie per toestel, in tekst
  if (pv && pv.isPlane && pv !== uitgelegd) { uitgelegd = pv; w.addMessage(pv.isGlider ? GLIDER_TIP.grond : assistVoor(pv) ? UITLEG_ONTSPANNEN : UITLEG_INSTAPPEN, 9, { kind: 'tip' }); }
  else if (!(pv && pv.isPlane)) uitgelegd = null;
  // Q is in het vliegtuig het roer (planecontrol.js) en niet "achterom kijken": zonder deze vlag
  // kantelt de camera naar achteren zodra je links stuurt. Alleen zetten zolang je zelf in de kist
  // zit, en alleen terugnemen als wij hem gezet hebben (de skûtsje-minigame gebruikt dezelfde vlag).
  if (pv && pv.isPlane) { w.noLookBack = true; vlagVanMij = true; }
  else if (vlagVanMij) { w.noLookBack = false; vlagVanMij = false; }
  showCard(pv && pv.isPlane ? pv : null, w, dt);
}

// De rand van de wereld: de provincie, anders de stad (zoals heliflight.js mapEdge).
function kaartRand(map) {
  return provinceMapBounds() || (map.meta && map.meta.bounds) || [-3068, -3895, 4253, 2666];
}
let randMeldAt = -Infinity;

export function flyPlane(v, dt, w) {
  const inp = bestuurInvoer(w, v) || w.input;
  const p = v.plane;
  const grond = groundOf(w.map);
  const inDeLucht = !!p && !p.onGround && !v.wrecked;
  // kwaliteitsronde 0.70 (S11): in de lucht draait de Kist bij de kaartrand zelf terug, en daken (de Martinitoren) zijn hard
  if (inDeLucht) {
    const e = planeEdgeStep(p, kaartRand(w.map), dt);
    p.heading = e.heading; p.x = e.x; p.y = e.y;
    if (e.rand && w.time - randMeldAt > 15) { randMeldAt = w.time; w.addMessage('Hier houdt Grunn op: de Kist draait terug', 3.5, { kind: 'tip' }); }
  }
  flyPlaneVehicle(v, dt, (k) => inp.isDown(k), inDeLucht ? planeSurfaceFn(w.map, grond) : grond, (x, y) => opBaan(w, x, y, v), windNu(w, v), assistVoor(v));
}

export const planeKind = { id: 'planes', initPhase: 'late', init: initPlanes, tickPhase: 'world', tick: updatePlanes };



// Levende vignetten in de wereld (v077, epic Wereld leeft): de regels staan in vignetten.js (puur), dit zet ze neer. Een vignet is een vaste
// groep gewone voetgangers (pedestrians.js Pedestrian, het bestaande kleding- en kapselsysteem; een scene-houding uit models3d_people.js) met
// props uit het propregister (vignetten3d.js tekent ze), op een echte plek van de stad. Wat er staat is een functie van (speldag, uur, weer):
// dezelfde plek heeft op hetzelfde moment dezelfde groep, ook na een uitstapje. Dichtbij (ACTIVEER_R) komt de groep in beeld, ver weg (WEG_R)
// is hij weer weg; eindigt de tijd of begint het te regenen terwijl je kijkt, dan lopen de figuren gewoon weg.
//
// Kosten: de planning (actieveVignetten) draait eens per PLAN_EVERY s over een handvol plekken; een nieuwe plek wordt over meerdere beelden
// gezocht (één kandidaat per beeld, hooguit een paar tientallen vrije-plekvragen) en hooguit één vignet per planning komt erbij. Het budget
// (MAX_ACTIEF figuren, MAX_GEANIMEERD bewegende) wordt bewaakt door budgetKies; verre figuren staan stil in hun basishouding en vallen onder
// de gewone afstands-LOD. Schakelaars: ?perfoff=vignetten (alles), vignetconcert, vignetwedstrijd, vignetdrukte; per speler de instelling
// levendeVignetten in Instellingen (op de host bepaalt die van de host wat er staat, alle spelers zien het via de snapshot).
//
// Samen spelen: de host plant en zet neer, voor de plekken rond ALLE spelers (zoals streeteventlive.js); een gast ziet de figuren in de gewone
// snapshot en de props als tijdelijke rekwisieten (coopextra.js registreerRekwisieten 'vignet', coopextra3d.js). Geen beloning, geen voortgang,
// geen eigen netwerkbericht; wie later aansluit ziet de lopende groepen gewoon. Zie docs/COOP-GAST.md, "Wereld leeft".
import { hoofdspeler, medespelers } from './players.js';
import { dist, isInWater } from './util.js';
import { Pedestrian, isSpawnHidden, walkerSpotClear, releaseFromScene } from './pedestrians.js';
import { setPedPose, isOnRoad, isInsideBuilding, CAR_ROAD_CATS, pushAudioEvent } from './pedgeom.js';
import { registreerRekwisieten } from './coopextra.js';
import { readClock } from './dailyrhythm.js';
import { perfOff } from './devflags.js';
import { getSettings } from './settings.js';
import { setPatrolZone } from './policemounts.js';
import { PED_SKIN_TONES } from './pedlooks.js';
import {
  PLEKKEN, PLEK_IDS, plekXY, actieveVignetten, rollenVan, naarWereld, figuurLook, budgetKies, concertPubliek, CONCERT, WEDSTRIJD,
  wedstrijdSupporters, wedstrijdKraam, drukteRollen, ACTIVEER_R, WEG_R, MAX_ACTIEF, BEWEGEND, VIGNETTEN,
} from './vignetten.js';
import { EUROBORG } from './fansjaal.js';

const PLAN_EVERY = 1.0;           // s tussen twee planningen
const SPAWN_MIN_HIDDEN = 58;      // m: dichterbij dan dit komt een groep alleen op een plek die uit beeld is
const MAX_PENDING = 1;            // hooguit zoveel plekken tegelijk zoeken
const TRIES_PER_FRAME = 1;        // kandidaatplekken per beeld bij het zoeken
const ORIENTS = 8;
const active = new Map();         // key -> { key, soort, id, plek, anchor, actors: [{ped, rol, pose, basis}], props, dog, stil, geluidAt }
const anchors = new Map();        // key -> { x, y, angle } | null (null: geen vrije plek, nooit opnieuw proberen deze dag)
const pending = new Map();        // key -> { cands, i, orients }
const clock = { hour: 14, weekday: 3, wet: 0 };
const st = { planAt: 0, version: 0, patrol: false };
const stats = { started: 0, ended: 0, failed: 0, msMax: 0, msLast: 0, actors: 0, animated: 0 };

export const vignetStats = () => ({ ...stats, aantal: active.size, keys: [...active.keys()] });
export const activeVignetten = () => active;
export const vignetVersion = () => st.version;
// de props van alle actieve vignetten (voor vignetten3d.js en de rekwisieten van de gasten)
export function vignetProps(out = []) {
  out.length = 0;
  for (const v of active.values()) for (const p of v.props) out.push(p);
  return out;
}
registreerRekwisieten('vignet', () => {
  const l = vignetProps([]);
  return l.map((p, i) => ({ x: p.x, y: p.y, z: 0, hoek: p.angle, soort: p.id, id: 5000 + i }));
});

// ---- de aan-uitschakelaars ------------------------------------------------------------------------------------------------------------------
const aan = () => !perfOff('vignetten') && getSettings().levendeVignetten !== false;

// ---- de plek zoeken (over meerdere beelden) -------------------------------------------------------------------------------------------------
const propOk = (map, x, y) => !isInsideBuilding(map, x, y) && !isInWater(map, x, y) && !isOnRoad(map, x, y, 0.2, CAR_ROAD_CATS);
function candidates(plekId, key) {
  const c = plekXY(plekId), zoek = PLEKKEN[plekId].zoek || 24, out = [{ x: c.x, y: c.y }];
  const off = (Math.abs(hashKey(key)) % 8) / 8 * Math.PI * 2;
  for (let r = 6; r <= zoek; r += 6) for (let k = 0; k < 8; k++) { const a = off + (k / 8) * Math.PI * 2 + r * 0.13; out.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }); }
  return out;
}
function hashKey(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; }
// Past de groep hier met deze hoek? Alle figuren op vrije grond en alle props niet in een gebouw, water of op een rijbaan.
function fits(map, cx, cy, ang, rollen, props) {
  for (const r of rollen) { const p = naarWereld(cx, cy, ang, r.dx, r.dy); if (!walkerSpotClear(map, p.x, p.y)) return false; }
  for (const q of props) { const p = naarWereld(cx, cy, ang, q.dx, q.dy); if (!propOk(map, p.x, p.y)) return false; }
  return true;
}
// Hoeken om te proberen: bij water alleen die met water vlak voor de groep, bij het stadion naar het stadion toe, anders acht vaste hoeken vanaf een zaadhoek.
function orientsFor(world, plek, cand, key) {
  const out = [];
  if (plek.xy && plek.xy[0] === EUROBORG.x) return [Math.atan2(EUROBORG.y - cand.y, EUROBORG.x - cand.x)];
  const start = (Math.abs(hashKey(key + 'o')) % ORIENTS) / ORIENTS * Math.PI * 2;
  for (let k = 0; k < ORIENTS; k++) {
    const a = start + (k / ORIENTS) * Math.PI * 2;
    if (plek.water && !isInWater(world.map, cand.x + Math.cos(a) * 6, cand.y + Math.sin(a) * 6)) continue;
    out.push(a);
  }
  return out;
}
function stepResolve(world, it) {
  const map = world.map;
  for (let n = 0; n < TRIES_PER_FRAME && it.i < it.cands.length; n++, it.i++) {
    const c = it.cands[it.i];
    for (const a of orientsFor(world, it.plek, c, it.key)) if (fits(map, c.x, c.y, a, it.rollen, it.props)) return { x: c.x, y: c.y, angle: a };
  }
  return it.i >= it.cands.length ? null : undefined;   // null: opgegeven, undefined: nog bezig
}

// ---- opbouwen en afbreken ---------------------------------------------------------------------------------------------------------------------
// De rollen, props en eigenschappen van een geplande groep (vignet, concert of wedstrijd).
function bouwOp(w, world) {
  if (w.soort === 'vignet') {
    const r = rollenVan(w.id, w.seed);
    return r ? { rollen: r.rollen, props: r.props, v: r.vignet } : null;
  }
  if (w.soort === 'concert') {
    const band = CONCERT.bandRollen.map((b, i) => ({ rol: b.rol, dx: b.dx, dy: b.dy, da: 0, pose: b.pose, look: 'student', seed: w.seed + i * 13, fase: i }));
    const publiek = concertPubliek(w.plan.dag, w.plan.publiek).map((p, i) => ({ ...p, seed: w.seed + 100 + i * 7 }));
    return { rollen: [...band, ...publiek], props: [{ id: 'podium', dx: 0.4, dy: 0, da: 0 }], v: { geluid: 'busker', nl: CONCERT.nl } };
  }
  if (w.soort === 'wedstrijd') {
    const s = wedstrijdSupporters(w.plan), k = wedstrijdKraam(w.plan);
    const rollen = [...s.rollen.map((r, i) => ({ ...r, seed: w.seed + i * 11 })), ...(k ? k.rollen.map((r, i) => ({ ...r, look: r.look || 'gewoon', seed: w.seed + 900 + i * 5, fase: 0 })) : [])];
    return { rollen, props: [...s.props, ...(k ? k.props : [])], v: { geluid: null, nl: WEDSTRIJD.nl } };
  }
  return null;
}

function makeActor(world, key, r, x, y, angle, seedBase) {
  const ped = new Pedestrian(x, y, angle);
  ped.state = 'idle';
  ped._lookSeed = ((Number.isFinite(r.seed) ? r.seed : seedBase) % 99991) / 97 + 0.5;   // vast per figuur: dezelfde kleding bij elke terugkeer
  ped.skin = PED_SKIN_TONES[Math.floor((((Number.isFinite(r.seed) ? r.seed : seedBase) * 2654435761) >>> 0) / 4294967296 * PED_SKIN_TONES.length)];   // en dezelfde huidtint
  const l = figuurLook(r.look, r.seed);
  if (l.clothing) ped.clothing = l.clothing;
  if (l.look) ped.look = l.look;
  ped.vignetKey = key;
  ped.scene = { x, y, angle, pose: r.pose, kind: 'vignet' };
  if (r.pose) setPedPose(ped, r.pose);
  world.pedestrians.push(ped);
  return ped;
}

function startGroup(world, w, anchor, spec, stil) {
  const v = { key: w.key, soort: w.soort, id: w.id, plek: w.plek, anchor, actors: [], props: [], dog: null, stil, geluidAt: 0, vignet: spec.v, until: 0 };
  for (const r of spec.rollen) {
    const p = naarWereld(anchor.x, anchor.y, anchor.angle, r.dx, r.dy);
    if (!walkerSpotClear(world.map, p.x, p.y)) continue;   // de groep groeit tijdens een wedstrijddag: een nieuwe figuur die niet past blijft weg
    const pose = r.pose || null;
    const ped = makeActor(world, w.key, { ...r, pose: stil ? basisPose(pose) : pose }, p.x, p.y, anchor.angle + r.da, w.seed);
    v.actors.push({ ped, rol: r.rol, pose, fase: r.fase || 0 });
  }
  for (const q of spec.props) { const p = naarWereld(anchor.x, anchor.y, anchor.angle, q.dx, q.dy); v.props.push({ id: q.id, x: p.x, y: p.y, angle: anchor.angle + q.da }); }
  if (spec.v && spec.v.hond && v.actors.length) {
    const owner = v.actors[0].ped;
    const dog = { kind: 'dog', breed: Math.floor((w.seed % 4)), color: (w.seed % 100) / 100, owner, x: owner.x + Math.cos(anchor.angle) * 3, y: owner.y + Math.sin(anchor.angle) * 3,
      angle: anchor.angle, speed: 0, state: 'loose', stateTimer: 0, bobSeed: (w.seed % 628) / 100, sideOffset: 0.6, looseTarget: null, looseSpeed: 4.2, nextTurnAt: 0 };
    (world.wildlife || (world.wildlife = [])).push(dog);
    v.dog = dog;
  }
  active.set(w.key, v);
  st.version++;
  stats.started++;
  return v;
}

// Een groep op afstand staat stil: alleen de basishouding (zitten en hurken blijven, de rest staat gewoon).
const basisPose = (pose) => (pose === 'sit' || pose === 'crouch' ? pose : null);
function zetStil(v, stil) {
  if (v.stil === stil) return;
  v.stil = stil;
  for (const a of v.actors) {
    const p = a.ped;
    if (!p || !p.scene || p.scene.kind !== 'vignet') continue;
    p.scene.pose = stil ? basisPose(a.pose) : a.pose;
    setPedPose(p, p.scene.pose);
  }
}

function removeGroup(world, v, laatLopen) {
  for (const a of v.actors) {
    const p = a.ped;
    if (!p) continue;
    if (p.scene && p.scene.kind === 'vignet') {
      if (laatLopen && world.pedestrians.includes(p)) { releaseFromScene(p); p.state = 'wander'; p.vignetKey = null; }
      else { setPedPose(p, null); const i = world.pedestrians.indexOf(p); if (i >= 0) world.pedestrians.splice(i, 1); }
    }
    a.ped = null;
  }
  if (v.dog) { v.dog.gone = true; v.dog = null; }
  active.delete(v.key);
  st.version++;
  stats.ended++;
}

// ---- per beeld ------------------------------------------------------------------------------------------------------------------------------
function spelersPlekken(world) {
  const eigen = hoofdspeler(world), lijst = eigen ? [eigen] : [];
  for (const r of medespelers(world)) { const b = r && (r.partner || r); if (b && Number.isFinite(b.x) && Number.isFinite(b.y)) lijst.push(b); }
  return lijst;
}
function stepDog(world, v) {
  const dog = v.dog;
  if (!dog || dog.gone) { v.dog = null; return; }
  const now = world.time, a = v.anchor;
  if (!dog.looseTarget || now > dog.nextTurnAt || dist(dog.x, dog.y, dog.looseTarget.x, dog.looseTarget.y) < 1.2) {
    for (let k = 0; k < 6; k++) {
      const ang = Math.random() * Math.PI * 2, r = 3 + Math.random() * 7, x = a.x + Math.cos(ang) * r, y = a.y + Math.sin(ang) * r;
      if (!walkerSpotClear(world.map, x, y)) continue;
      dog.looseTarget = dog.looseTarget || { x: 0, y: 0 }; dog.looseTarget.x = x; dog.looseTarget.y = y;
      break;
    }
    dog.nextTurnAt = now + 2 + Math.random() * 2.5;
    dog.looseSpeed = 3.6 + Math.random() * 1.2;
  }
}

// De patrouille van de politieruiters op een wedstrijddag: een tijdelijke zone bij het stadion in policemounts.js (rustige stap, groeten, bestaande AI).
function ruiterZone(plan) {
  const aanNu = !!plan && !perfOff('vignetwedstrijd');
  if (!aanNu && !st.patrol) return;
  st.patrol = aanNu;
  setPatrolZone('Euroborg wedstrijddag', aanNu ? { name: 'Euroborg wedstrijddag', x: EUROBORG.x, y: EUROBORG.y - 70, r: WEDSTRIJD.patrouilleStraal, max: plan.ruiters, paarden: true } : null);
}

function plan(world, p, plekken) {
  const day = world.calendar ? world.calendar.day : 1;
  const opties = { concert: !perfOff('vignetconcert'), wedstrijd: !perfOff('vignetwedstrijd') };
  const want = actieveVignetten(day, clock.hour, { wet: clock.wet }, opties);
  const wantKeys = new Set(want.map((w) => w.key));
  const wedstrijd = want.find((w) => w.soort === 'wedstrijd');
  ruiterZone(wedstrijd ? wedstrijd.plan : null);
  // drukte op de drukke plekken: een vignet met sleutel drukte@<plek>@<blok>
  if (!perfOff('vignetdrukte')) for (const plek of PLEK_IDS) {
    const rol = drukteRollen(plek, day, clock.hour, clock.wet);
    if (!rol.length) continue;
    const blok = Math.floor(clock.hour / 3);
    const dk = `drukte@${plek}@${day}.${blok}`;
    want.push({ key: dk, id: 'drukte', plek, seed: 5000 + PLEK_IDS.indexOf(plek) * 131 + day * 7 + blok, soort: 'drukte', rollen: rol });
    wantKeys.add(dk);
  }
  // wat er niet meer hoort te staan: de tijd is om, het regent, de speler is ver weg (verre groepen verdwijnen stil, dichtbije lopen weg)
  for (const v of [...active.values()]) {
    const d = nearest(plekken, v.anchor.x, v.anchor.y);
    if (!wantKeys.has(v.key) || d > WEG_R) removeGroup(world, v, !wantKeys.has(v.key) && v.soort !== 'drukte' && d < 60);   // dichtbij lopen ze gewoon weg
  }
  // de kandidaten binnen bereik, dichtbij eerst
  const items = [];
  for (const w of want) {
    const c = plekXY(w.plek);
    if (!c) continue;
    const d = nearest(plekken, c.x, c.y);
    if (d > ACTIVEER_R + PLEKKEN[w.plek].zoek) continue;
    const spec = specOf(w, world);
    if (!spec) continue;
    const a = active.get(w.key), anc = a ? a.anchor : anchors.get(w.key);
    if (anc === null) continue;
    const pos = anc || c;
    items.push({ key: w.key, x: pos.x, y: pos.y, n: spec.rollen.length, animated: spec.rollen.filter((r) => BEWEGEND.has(r.pose)).length, w, spec });
  }
  const gekozen = budgetKies(items, plekken.map((b) => ({ x: b.x, y: b.y })));
  const byKey = new Map(items.map((it) => [it.key, it]));
  const keep = new Set(gekozen.map((g) => g.key));
  for (const g of gekozen) { const v = active.get(g.key); if (v) zetStil(v, g.stil); }
  for (const v of [...active.values()]) if (!keep.has(v.key) && wantKeys.has(v.key)) removeGroup(world, v, false);   // het budget is op: de verste valt weg
  let nieuw = 0;
  for (const g of gekozen) {
    if (active.has(g.key) || nieuw >= 1) continue;
    const it = byKey.get(g.key);
    let anc = anchors.get(g.key);
    if (anc === undefined) {
      if (pending.size >= MAX_PENDING && !pending.has(g.key)) continue;
      let it2 = pending.get(g.key);
      if (!it2) { it2 = { key: g.key, plek: PLEKKEN[it.w.plek], cands: candidates(it.w.plek, g.key), i: 0, rollen: it.spec.rollen, props: it.spec.props }; pending.set(g.key, it2); }
      continue;   // het zoeken loopt per beeld (stepPending)
    }
    if (!anc) continue;
    const d = nearest(plekken, anc.x, anc.y);
    if (d > ACTIVEER_R || (d < SPAWN_MIN_HIDDEN && !isSpawnHidden(world, anc.x, anc.y))) continue;
    startGroup(world, it.w, anc, it.spec, g.stil);
    nieuw++;
  }
}
function nearest(plekken, x, y) { let m = Infinity; for (const b of plekken) m = Math.min(m, dist(x, y, b.x, b.y)); return m; }
const specCache = new Map();
function specOf(w, world) {
  if (w.soort === 'drukte') return { rollen: w.rollen, props: [], v: { geluid: null, nl: 'Drukte' } };
  const k = w.key + (w.plan && w.plan.supporters != null ? '|' + w.plan.supporters : '');
  let s = specCache.get(k);
  if (!s) { s = bouwOp(w, world); if (specCache.size > 64) specCache.clear(); specCache.set(k, s); }
  return s;
}
function stepPending(world) {
  for (const [key, it] of pending) {
    const r = stepResolve(world, it);
    if (r === undefined) return;   // één per beeld
    pending.delete(key);
    anchors.set(key, r || null);
    if (!r) stats.failed++;
    return;
  }
}

// Geluid: de straatmuzikanten en de markt, met pauzes; dezelfde audiogebeurtenissen als streeteventlive.js.
function stepAudio(world, plekken) {
  const now = world.time;
  for (const v of active.values()) {
    const g = v.vignet && v.vignet.geluid;
    if (!g || now < v.geluidAt || v.stil) continue;
    if (nearest(plekken, v.anchor.x, v.anchor.y) > 40) continue;
    if (g === 'markt') { v.geluidAt = now + 4 + Math.random() * 4; pushAudioEvent(world, { kind: 'marktgeroezemoes', x: v.anchor.x, y: v.anchor.y }); }
    else { v.geluidAt = now + 7 + Math.random() * 6; pushAudioEvent(world, { kind: 'busker', x: v.anchor.x, y: v.anchor.y, pat: Math.floor(Math.random() * 3), duo: v.soort === 'concert' }); }
  }
}

// Wie wegrende (een schot, een auto op de stoep) is geen figuur van de groep meer.
function schoon(world) {
  for (const v of active.values()) for (const a of v.actors) {
    const p = a.ped;
    if (p && (p.state === 'dead' || !p.scene || p.scene.kind !== 'vignet' || !world.pedestrians.includes(p))) { if (p) p.vignetKey = null; a.ped = null; }
  }
}

export function updateVignetten(dt, world) {
  if (!world || !world.map || !world.pedestrians || world.paused) return;
  if (!aan()) { if (active.size || st.patrol) { for (const v of [...active.values()]) removeGroup(world, v, false); ruiterZone(null); } return; }
  const t0 = performance.now();
  readClock(world, clock);
  stepPending(world);
  if (world.time >= st.planAt) {
    st.planAt = world.time + PLAN_EVERY;
    const plekken = spelersPlekken(world);
    if (plekken.length && !world.interiorActive) { schoon(world); plan(world, plekken[0], plekken); }
  }
  let n = 0, an = 0;
  const plekken = spelersPlekken(world);
  for (const v of active.values()) { stepDog(world, v); n += v.actors.length; if (!v.stil) an += v.actors.length; }
  stepAudio(world, plekken);
  stats.actors = n; stats.animated = an;
  const ms = performance.now() - t0;
  stats.msLast = ms;
  if (ms > stats.msMax) stats.msMax = ms;
}

// Voor de beeldpagina en de spelbot: alles in één keer opruimen (bij een nieuw spel of laden).
export function resetVignetten(world) {
  for (const v of [...active.values()]) removeGroup(world, v, false);
  anchors.clear(); pending.clear(); specCache.clear();
  ruiterZone(null);
}
export const __testing = { MAX_ACTIEF, VIGNETTEN };

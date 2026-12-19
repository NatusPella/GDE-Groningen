// Samen spelen (#1697, vervolg op #1669): het eigen lopen van een gast voelt direct, ook met 80 ms vertraging. Pure koppeling tussen de kern
// in net/voorspelling.js (herstel) en de gastlus: de gast rekent zijn eigen poppetje te voet vooruit met dezelfde beweging als de host
// (coop.js stepSlot2: dezelfde looptempo's en optrekken) en trekt het zacht naar de stand die de host terugstuurt. De host blijft de baas over
// de echte stand (botsingen, water, teleports): groter dan SNAP_M of een geblokkeerde stap wordt direct overgenomen. Dit is geen hostrecht:
// elke gast corrigeert alleen zijn eigen tekening, de host simuleert elke speler gelijk. Het voertuig van een gast voorspelt verderop in dit bestand (voorspeldVoertuig, #1697 vervolg): een vereenvoudigd rijmodel met dezelfde kernen als Vehicle.applyControls (gas, rem, sturen), met een uitzetter.
// Geen DOM, geen THREE, geen netwerk (scripts/multiplayervoorspel_test.mjs).
import { P2_WALK, P2_RUN, cameraRelative } from './coop.js';
import { BUK_TEMPO, KNOP_RENNEN, KNOP_BUK } from './coopspeler.js';
import { herstel, SNAP_M } from './net/voorspelling.js';
import { INTERP_DELAY } from './net/interp.js';

const OPTREK_PER_S = 14;      // zoals stepSlot2: de snelheid volgt de gewenste snelheid met dit tempo (1/s)
const LATENTIE_MAX_S = 0.5;   // hoeveel vertraging we de host maximaal toerekenen (een hapering is geen latentie)
export const TOLERANTIE_M = 0.25;    // binnen deze afstand van de host laten we de voorspelling met rust (de stand van de host loopt achter)
const HERSTEL_BEWEGING = 0.5; // tijdens het lopen trekken we maar half zo hard bij als in rust
const GEBLOKKEERD_SNELHEID = 0.3; // m/s: de host zegt dat we stilstaan terwijl de stick duwt: een muur of een obstakel
const GEBLOKKEERD_EXTRA_S = 0.15; // s: zoveel langer dan de vertraging moeten we duwen voor het een muur heet
const MAX_DT = 0.1;           // een grotere stap (een hapering) rekenen we niet door

const eindig = (n) => Number.isFinite(n);

// Een lege voorspelling. aan: of de vorige beeldstap voorspeld werd (na een voertuig, zwemmen of wachten beginnen we weer bij de host).
export const nieuweVoorspelling = () => ({ aan: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, auth: null, avx: 0, avy: 0, duwT: 0 });

// Mag de eigen beweging nu voorspeld worden? Alleen te voet, in je eigen lichaam, met een invoer van dit beeld. Alles wat het lichaam van de
// gast door iets anders laat bewegen (een voertuig, zwemmen, zitten, een wedstrijd, een filmpje, neerliggen, wachten) volgt gewoon de host.
export function magVoorspellen(world, p = {}, { inWater = false } = {}) {
  if (!world || world.coopRole !== 'client') return false;
  const m = world.coopEigenInvoer;
  if (!m || !eindig(m.mx) || !eindig(m.my)) return false;
  if (p.inVeh || p.down || p.sit || inWater) return false;
  if (world.coopInVoertuig || world.coopHold || world.coopWedstrijd || world.coopBestuurder || world.coopWiel) return false;
  if (world.paused || world.coopHeistDial || (world.coopScene && world.coopScene.filmpje)) return false;
  if (world.coopVoorspelUit) return false; // nooduitgang: terug naar de kale snapshot
  return true;
}

// Eén stap van de eigen tekening met dezelfde beweging als de host (stepSlot2 + cameraRelative). m: { mx, my, buttons, yaw }.
export function loopStap(vs, m, dt) {
  const len = Math.hypot(m.mx, m.my), sx = len > 1 ? 1 / len : 1;
  const buks = !!((m.buttons || 0) & KNOP_BUK), tempo = buks ? BUK_TEMPO : 1;
  const run = !!((m.buttons || 0) & KNOP_RENNEN) && !buks;
  const dir = cameraRelative({ x: m.mx * sx * tempo, y: m.my * sx * tempo }, eindig(m.yaw) ? m.yaw : 0);
  const sp = run ? P2_RUN : P2_WALK, wx = dir.x * sp, wy = dir.y * sp;
  const acc = Math.min(1, OPTREK_PER_S * dt);
  vs.vx += (wx - vs.vx) * acc; vs.vy += (wy - vs.vy) * acc;
  if (m.mx || m.my) vs.angle = Math.atan2(wy, wx);
  vs.x += vs.vx * dt; vs.y += vs.vy * dt;
  return vs;
}

// De stand van de host naar nu gerekend: wat de host terugstuurt loopt INTERP_DELAY plus de omlooptijd achter op wat wij nu zien.
const hostVooruit = (auth, snelheid, rttS = 0) => {
  const lat = Math.min(LATENTIE_MAX_S, INTERP_DELAY + Math.max(0, eindig(rttS) ? rttS : 0));
  return { x: auth.x + snelheid.x * lat, y: auth.y + snelheid.y * lat };
};

// De hoofdfunctie, elke beeldstap van een gast. auth: { x, y, angle } van de host (het snapshot van ons eigen lichaam); m: de invoer van dit beeld;
// geeft de te tekenen { x, y, vx, vy, angle } of null als er niet voorspeld wordt (dan is de stand van de host de stand).
export function voorspelEigen(vs, auth, m, dt, { rttS = 0, magNu = true } = {}) {
  if (!vs || !auth || !eindig(auth.x) || !eindig(auth.y)) return null;
  const d = Math.max(0, Math.min(MAX_DT, eindig(dt) ? dt : 0));
  // de snelheid van de host uit de verplaatsing tussen twee snapshots (zacht gemiddeld): de host stuurt haar niet mee
  if (vs.auth && d > 0) {
    const jump = Math.hypot(auth.x - vs.auth.x, auth.y - vs.auth.y);
    if (jump <= SNAP_M) { const k = Math.min(1, 10 * d); vs.avx += ((auth.x - vs.auth.x) / d - vs.avx) * k; vs.avy += ((auth.y - vs.auth.y) / d - vs.avy) * k; }
    else { vs.avx = 0; vs.avy = 0; }
  }
  vs.auth = { x: auth.x, y: auth.y };
  if (!magNu || !m) { vs.aan = false; vs.x = auth.x; vs.y = auth.y; vs.vx = vs.avx; vs.vy = vs.avy; vs.angle = eindig(auth.angle) ? auth.angle : vs.angle; return null; }
  if (!vs.aan) { vs.aan = true; vs.x = auth.x; vs.y = auth.y; vs.vx = vs.avx; vs.vy = vs.avy; vs.angle = eindig(auth.angle) ? auth.angle : 0; }
  loopStap(vs, m, d);
  const doel = hostVooruit(auth, { x: vs.avx, y: vs.avy }, rttS);
  const fout = Math.hypot(doel.x - vs.x, doel.y - vs.y);
  const duwt = !!(m.mx || m.my) && Math.hypot(m.mx, m.my) > 0.3;
  // de host staat stil terwijl wij duwen en we liggen ervoor: een muur. Stop de voorspelde snelheid, dan haalt het herstel ons terug
  // (pas als we langer duwen dan de host nodig heeft om het te merken: aan het begin van een stap staat de host nog even stil)
  vs.duwT = duwt ? (vs.duwT || 0) + d : 0;
  const wachtS = Math.min(LATENTIE_MAX_S, INTERP_DELAY + Math.max(0, eindig(rttS) ? rttS : 0)) + GEBLOKKEERD_EXTRA_S;
  if (duwt && vs.duwT > wachtS && Math.hypot(vs.avx, vs.avy) < GEBLOKKEERD_SNELHEID && fout > TOLERANTIE_M / 2) { vs.vx = 0; vs.vy = 0; }
  if (fout > SNAP_M) { vs.x = auth.x; vs.y = auth.y; vs.vx = vs.avx; vs.vy = vs.avy; }
  else if (fout > TOLERANTIE_M) {
    const r = herstel({ x: vs.x, y: vs.y, vx: vs.vx, vy: vs.vy }, { x: doel.x, y: doel.y, vx: vs.avx, vy: vs.avy }, d * (duwt ? HERSTEL_BEWEGING : 1));
    vs.x = r.x; vs.y = r.y;
  }
  return { x: vs.x, y: vs.y, vx: vs.vx, vy: vs.vy, angle: vs.angle };
}

// De koppeling met de gastlus (coopclient.js applyHostState): geeft de voorspelde stand voor het eigen lichaam van de gast, of null (kale host).
// p is het snapshot van ons eigen lichaam; de staat zit op de wereld en gaat nooit over het net of de schijf.
export function voorspeldeStand(world, p, dt, opties = {}) {
  if (!world || world.coopRole !== 'client') return null;
  const vs = world.coopVoorspel || (world.coopVoorspel = nieuweVoorspelling());
  const mag = magVoorspellen(world, p, opties);
  return voorspelEigen(vs, p, world.coopEigenInvoer, dt, { rttS: Number(world.coopRttS) || 0, magNu: mag });
}

// ---- het voertuig van een gast (#1697, vervolg) --------------------------------------------------------------------------------------------------
// Een gast die zelf stuurt (world.coopWiel) rekent zijn eigen voertuig vooruit met een vereenvoudigd model van Vehicle.applyControls: de snelheid volgt gas en
// rem (met dezelfde terugval bij tegen-de-rijrichting-in gas geven), het stuur volgt de as met dezelfde snelheid en de draaisnelheid is begrensd door de
// draaicirkel van het model. Alles wat het echte model extra heeft (slippen, drift, schade, nat wegdek, schakelen) hoort bij de host: die blijft de baas
// en trekt de tekening terug (groter dan VOERTUIG_SNAP_M of een geblokkeerde stap wordt direct overgenomen). Dit is geen hostrecht: elke gast corrigeert
// alleen zijn eigen tekening, de host simuleert elk voertuig gelijk. Alleen wegvoertuigen; boten, helikopters, vliegtuigen en tweewielers volgen de host.
// Uitzetter: world.coopVoertuigVoorspelUit (zoals coopVoorspelUit te voet). Gekoppeld in coopclient.js applyHostState en coopentities3d.js syncHostEntities (eigenVoertuigStand), standaard AAN sinds de rijwaarden meegaan (bericht vparam, scripts/multiplayervoorspel_params_test.mjs); ?voertuigvoorspel=0 zet het uit.
export const VOERTUIG_SOORTEN = new Set(['auto', 'bus', 'vracht']);
export const VOERTUIG_SNAP_M = 8;            // m: bij 25 m/s is 0,3 s vertraging al 7,5 m; groter dan dit is een botsing of teleport
export const VOERTUIG_HOEK_SNAP = 1.1;       // rad: een draai die de host heel anders ziet (aanrijding, spin) nemen we direct over
const V_TOLERANTIE_M = 0.35;
const V_HERSTEL_BEWEGING = 0.5;
const V_BIJTREK_PER_S = 7;                   // 1/s: hoe snel het verschil met de host kleiner wordt
const V_STUUR_VOLG = 5, V_STUUR_TERUG = 7;   // 1/s, zoals PLAYER_STEER_RATE en PLAYER_STEER_RETURN in vehicle.js
const V_ACHTERUIT = 0.25;                    // REVERSE_FACTOR
const V_GEBLOKKEERD_V = 0.8;                 // m/s: de host staat (bijna) stil terwijl wij gas geven: een muur of een ander voertuig
const V_VERSLEPEN_S = 0.2;                   // s: zo lang laten we de snelheid van de host na de start nog in de wind
const normHoek = (a) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

// De parameters uit het model van het voertuig (Vehicle.model: maxSpeed, accel, brake, turnRate) en de afstelling van de speler (tune: { top, accel, brake },
// vehicle/tuning.js playerTune: een speler rijdt anders dan het verkeer). Wat ontbreekt krijgt een gewone auto.
export function voertuigParams(model = {}, tune = null) {
  const f = (v, d) => (eindig(v) && v > 0 ? v : d);
  const len = f(model.len, 4.4), bus = model.name === 'bus', midi = model.name === 'midibus';
  // draaicirkel en zijdelingse grip zoals vehicle/tuning.js ze voor de speler neemt (minTurnRadius, lateralGrip)
  const t = tune || {};
  return { top: f(t.top, f(model.maxSpeed, 30)), accel: f(t.accel, f(model.accel, 6)), brake: f(t.brake, f(model.brake, 14)), turnRate: f(model.turnRate, 2.6), radius: bus ? 10.5 : midi ? 8.5 : len * 1.25, grip: bus || midi ? 3.9 : 23, len };
}
export const nieuweVoertuigVoorspelling = () => ({ aan: false, x: 0, y: 0, angle: 0, speed: 0, steer: 0, auth: null, avx: 0, avy: 0, duwT: 0, sinds: 0 });

// Mag het eigen voertuig nu voorspeld worden? Alleen als de gast zelf het stuur heeft van een wegvoertuig, met een invoer van dit beeld.
export function magVoertuigVoorspellen(world, p = {}, { soort = 'auto' } = {}) {
  if (!world || world.coopRole !== 'client') return false;
  const m = world.coopEigenInvoer;
  if (!m || !eindig(m.mx) || !eindig(m.my)) return false;
  if (!p.inVeh || !(world.coopWiel || world.coopBestuurder) || p.down) return false; // bijrijder met het stuur, of de bestuurder zelf (zijn eigen auto)
  if (!VOERTUIG_SOORTEN.has(soort)) return false;
  if (world.coopHold || world.coopWedstrijd || world.paused || world.coopHeistDial || (world.coopScene && world.coopScene.filmpje)) return false;
  if (world.coopVoertuigVoorspelUit) return false; // nooduitgang: terug naar de kale snapshot
  return true;
}

// Eén stap van de eigen tekening van het voertuig. m: { mx, my, buttons }: my < 0 is gas, my > 0 rem of achteruit, mx het stuur, bit 2 de handrem.
export function voertuigStap(vs, m, dt, par) {
  const gasIn = Math.max(-1, Math.min(1, -(eindig(m.my) ? m.my : 0))), gas = Math.abs(gasIn) < 0.1 ? 0 : gasIn;
  const handrem = !!((m.buttons || 0) & 2) ? 1 : 0, as = Math.max(-1, Math.min(1, eindig(m.mx) ? m.mx : 0));
  const abs = Math.abs(vs.speed), tegen = gas !== 0 && abs > 0.3 && Math.sign(gas) !== Math.sign(vs.speed);
  let rem = handrem * par.brake;
  if (tegen) rem = Math.max(rem, par.brake * 0.85 * Math.abs(gas));
  if (rem > 0) { const d = rem * dt; vs.speed = vs.speed > 0 ? Math.max(0, vs.speed - d) : Math.min(0, vs.speed + d); }
  else if (gas !== 0) {
    const lim = gas > 0 ? par.top : par.top * V_ACHTERUIT, ruimte = lim > 0 ? Math.max(0, Math.min(1, 1 - abs / lim)) : 0;
    vs.speed += gas * par.accel * (0.2 + 0.8 * Math.sqrt(ruimte)) * dt;
  } else { const d = 2.5 * dt; vs.speed = vs.speed > 0 ? Math.max(0, vs.speed - d) : Math.min(0, vs.speed + d); }
  vs.speed = Math.max(-par.top * V_ACHTERUIT, Math.min(par.top, vs.speed));
  const terug = Math.abs(as) < Math.abs(vs.steer) || as * vs.steer < 0, rate = (terug ? V_STUUR_TERUG : V_STUUR_VOLG) * dt;
  vs.steer += Math.max(-rate, Math.min(rate, as - vs.steer));
  const yaw = vs.steer * Math.min(Math.abs(vs.speed) / par.radius, par.turnRate, par.grip / Math.max(1e-3, Math.abs(vs.speed))) * (vs.speed < 0 ? -1 : 1);
  vs.angle = normHoek(vs.angle + yaw * dt);
  vs.x += Math.cos(vs.angle) * vs.speed * dt; vs.y += Math.sin(vs.angle) * vs.speed * dt;
  return vs;
}

// De hoofdfunctie, elke beeldstap van een gast die stuurt. auth: { x, y, angle } van de host (het lichaam of het voertuig in het snapshot); geeft de te tekenen
// { x, y, angle, speed } of null als er niet voorspeld wordt. par: voertuigParams(model).
export function voorspelVoertuig(vs, auth, m, dt, { rttS = 0, magNu = true, par = voertuigParams() } = {}) {
  if (!vs || !auth || !eindig(auth.x) || !eindig(auth.y)) return null;
  const d = Math.max(0, Math.min(MAX_DT, eindig(dt) ? dt : 0));
  if (vs.auth && d > 0) { // de snelheid van de host uit twee snapshots (zacht gemiddeld)
    const sprong = Math.hypot(auth.x - vs.auth.x, auth.y - vs.auth.y);
    if (sprong <= VOERTUIG_SNAP_M) { const k = Math.min(1, 10 * d); vs.avx += ((auth.x - vs.auth.x) / d - vs.avx) * k; vs.avy += ((auth.y - vs.auth.y) / d - vs.avy) * k; }
    else { vs.avx = 0; vs.avy = 0; }
  }
  vs.auth = { x: auth.x, y: auth.y, angle: eindig(auth.angle) ? auth.angle : null };
  const hoekHost = eindig(auth.angle) ? auth.angle : vs.angle;
  const langs = (hoek) => vs.avx * Math.cos(hoek) + vs.avy * Math.sin(hoek);   // de snelheid van de host in de rijrichting
  const neemOver = () => { vs.x = auth.x; vs.y = auth.y; vs.angle = hoekHost; vs.speed = langs(hoekHost); };
  if (!magNu || !m) { vs.aan = false; vs.steer = 0; neemOver(); return null; }
  if (!vs.aan) { vs.aan = true; vs.steer = 0; vs.duwT = 0; neemOver(); }
  voertuigStap(vs, m, d, par);
  const lat = Math.min(LATENTIE_MAX_S, INTERP_DELAY + Math.max(0, eindig(rttS) ? rttS : 0));
  const doel = { x: auth.x + vs.avx * lat, y: auth.y + vs.avy * lat };   // waar de host ons nu zou hebben
  const fout = Math.hypot(doel.x - vs.x, doel.y - vs.y), hoekFout = normHoek(hoekHost - vs.angle);
  const duwt = Math.abs(m.my) > 0.3;
  vs.duwT = duwt ? (vs.duwT || 0) + d : 0;
  if (duwt && vs.duwT > lat + GEBLOKKEERD_EXTRA_S && Math.hypot(vs.avx, vs.avy) < V_GEBLOKKEERD_V && Math.abs(vs.speed) > V_GEBLOKKEERD_V && fout > V_TOLERANTIE_M) vs.speed = 0;
  if (fout > VOERTUIG_SNAP_M || Math.abs(hoekFout) > VOERTUIG_HOEK_SNAP) neemOver();
  else {
    if (fout > V_TOLERANTIE_M) {
      // zacht bijtrekken (net/voorspelling.js herstel neemt alles boven SNAP_M = 3 m meteen over, en een voertuig mag verder uit elkaar liggen)
      const f = Math.min(1, V_BIJTREK_PER_S * d * (duwt ? V_HERSTEL_BEWEGING : 1));
      vs.x += (doel.x - vs.x) * f; vs.y += (doel.y - vs.y) * f;
    }
    vs.angle = normHoek(vs.angle + hoekFout * Math.min(1, 4 * d * (duwt ? V_HERSTEL_BEWEGING : 1)));
  }
  return { x: vs.x, y: vs.y, angle: vs.angle, speed: vs.speed };
}

// De koppeling met de gastlus voor een gast die stuurt. p is het snapshot van ons eigen lichaam (in een voertuig staat het op het voertuig); model: het
// model van dat voertuig en tune de afstelling van de speler (voor voertuigParams), soort: 'auto' | 'bus' | 'vracht' | ... De staat zit op de wereld en gaat nooit over het net of de schijf.
export function voorspeldVoertuig(world, p, dt, { model = null, tune = null, soort = 'auto' } = {}) {
  if (!world || world.coopRole !== 'client') return null;
  const vs = world.coopVoertuigVoorspel || (world.coopVoertuigVoorspel = nieuweVoertuigVoorspelling());
  const mag = magVoertuigVoorspellen(world, p, { soort });
  return voorspelVoertuig(vs, p, world.coopEigenInvoer, dt, { rttS: Number(world.coopRttS) || 0, magNu: mag, par: voertuigParams(model || {}, tune) });
}

// De rijwaarden van het voertuig dat een gast bestuurt (#1697): het snapshot kent alleen lengte en soort, dus zonder dit rekende de gast met de
// standaard van een gewone auto (30 m/s, optrekken 6) en trok de host een snelle of afgestelde auto steeds terug (rubberbanden). Wie het spel opende
// stuurt per gast die stuurt een klein bericht { k: 'vparam', v: VPARAM_VERSIE, id, top, accel, brake, turn, len, bus } met de echte waarden
// (Vehicle.model plus de afstelling van de speler, vehicle/tuning.js playerTune) zodra ze veranderen en elke VPARAM_ELKE_S opnieuw. Een andere versie
// of een oude host: niets, dan blijft de standaard. Geen geld, voortgang of hostrecht: elke gast krijgt alleen de waarden van zijn eigen voertuig.
export const VPARAM_VERSIE = 1;
export const VPARAM_ELKE_S = 3;
const r2 = (n) => Math.round(n * 100) / 100;
export function voertuigParamsBericht(id, v, tune = null) {
  if (id == null || !v || !v.model) return null;
  const m = v.model, t = tune || {};
  const top = eindig(t.top) ? t.top : m.maxSpeed, accel = eindig(t.accel) ? t.accel : m.accel, brake = eindig(t.brake) ? t.brake : m.brake;
  if (![top, accel, brake].every((x) => eindig(x) && x > 0)) return null;
  return { k: 'vparam', v: VPARAM_VERSIE, id, top: r2(top), accel: r2(accel), brake: r2(brake), turn: r2(eindig(m.turnRate) && m.turnRate > 0 ? m.turnRate : 2.6), len: r2(eindig(m.len) ? m.len : 4.4), bus: m.name === 'bus' ? 1 : m.name === 'midibus' ? 2 : 0 };
}
export function leesVoertuigParams(body) {
  if (!body || body.v !== VPARAM_VERSIE || body.id == null) return null;
  const ok = (x, lo, hi) => eindig(x) && x >= lo && x <= hi;
  if (!ok(body.top, 0.5, 200) || !ok(body.accel, 0.01, 100) || !ok(body.brake, 0.01, 200) || !ok(body.turn, 0.01, 10) || !ok(body.len, 0.5, 40)) return null;
  return { id: body.id, top: body.top, accel: body.accel, brake: body.brake, turn: body.turn, len: body.len, bus: body.bus | 0 };
}
// Bij de gast (coopnet.js, bericht 'vparam'): de laatst ontvangen waarden. Dit bestand is de enige schrijver.
export function zetVoertuigParams(world, body) {
  const p = leesVoertuigParams(body);
  if (!world || !p) return false;
  world.coopVoertuigParams = p;
  return true;
}
// Het model en de afstelling voor voertuigParams: de ontvangen waarden als ze bij dit voertuig horen, anders lengte en soort uit het snapshot.
export function modelVoorVoertuig(world, v) {
  const p = world && world.coopVoertuigParams;
  if (p && v && p.id === v.id) return { model: { len: p.len, name: p.bus === 1 ? 'bus' : p.bus === 2 ? 'midibus' : '', turnRate: p.turn, maxSpeed: p.top, accel: p.accel, brake: p.brake }, tune: { top: p.top, accel: p.accel, brake: p.brake } };
  return { model: { len: v && v.len, name: v && v.soort === 'bus' ? 'bus' : '' }, tune: null };
}

// De koppeling aan het beeld (#1697): het voertuig van het eigen lichaam van deze gast. Het gezag is de stand van het voertuig in de lijst van de host
// (world.coopHost, van het vorige beeld); geeft { x, y, angle, speed } voor het eigen lichaam en de tekening, en zet world.coopVoertuigStand voor
// coopentities3d.js syncHostEntities (dat zet het meegebouwde voertuig op die plek). Zonder stuur, voertuig in de lijst, of een toegestane soort: null en
// de stand wordt gewist, dus de kale snapshot. De staat zit op de wereld en gaat nooit over het net of de schijf.
// Het einde van een sessie (coopnet.js): de voorspelling en de stand van het eigen voertuig vallen weg; zo blijft dit bestand de enige schrijver.
export function wisVoertuigVoorspelling(world) { world.coopVoertuigVoorspel = null; world.coopVoertuigStand = null; world.coopVoertuigParams = null; }
export function eigenVoertuigStand(world, p, dt) {
  if (!world || world.coopRole !== 'client') return null;
  const wis = () => { world.coopVoertuigStand = null; return null; };
  if (!p || !p.inVeh || p.vehicle == null) return wis();
  const lijst = world.coopHost && world.coopHost.voertuigen;
  const v = Array.isArray(lijst) ? lijst.find((x) => x.id === p.vehicle) : null;
  if (!v || !eindig(v.x) || !eindig(v.y)) return wis();
  const auth = { x: v.x, y: v.y, angle: eindig(v.angle) ? v.angle : p.angle, inVeh: true, down: p.down };
  const { model, tune } = modelVoorVoertuig(world, v);
  const r = voorspeldVoertuig(world, auth, dt, { model, tune, soort: v.soort });
  if (!r) return wis();
  world.coopVoertuigStand = { id: v.id, x: r.x, y: r.y, angle: r.angle };
  return r;
}

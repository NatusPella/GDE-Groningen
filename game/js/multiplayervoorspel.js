// Samen spelen (#1697, vervolg op #1669): het eigen lopen van een gast voelt direct, ook met 80 ms vertraging. Pure koppeling tussen de kern
// in net/voorspelling.js (herstel) en de gastlus: de gast rekent zijn eigen poppetje te voet vooruit met dezelfde beweging als de host
// (coop.js stepSlot2: dezelfde looptempo's en optrekken) en trekt het zacht naar de stand die de host terugstuurt. De host blijft de baas over
// de echte stand (botsingen, water, teleports): groter dan SNAP_M of een geblokkeerde stap wordt direct overgenomen. Dit is geen hostrecht:
// elke gast corrigeert alleen zijn eigen tekening, de host simuleert elke speler gelijk. Een voertuig voorspelt hier niet (zie docs/COOP-GAST.md).
// Geen DOM, geen THREE, geen netwerk (scripts/multiplayervoorspel_test.mjs).
import { P2_WALK, P2_RUN, cameraRelative } from './coop.js';
import { BUK_TEMPO, KNOP_RENNEN, KNOP_BUK } from './coopspeler.js';
import { herstel, SNAP_M } from './net/voorspelling.js';
import { INTERP_DELAY } from './net/interp.js';

export const OPTREK_PER_S = 14;      // zoals stepSlot2: de snelheid volgt de gewenste snelheid met dit tempo (1/s)
export const LATENTIE_MAX_S = 0.5;   // hoeveel vertraging we de host maximaal toerekenen (een hapering is geen latentie)
export const TOLERANTIE_M = 0.25;    // binnen deze afstand van de host laten we de voorspelling met rust (de stand van de host loopt achter)
export const HERSTEL_BEWEGING = 0.5; // tijdens het lopen trekken we maar half zo hard bij als in rust
export const GEBLOKKEERD_SNELHEID = 0.3; // m/s: de host zegt dat we stilstaan terwijl de stick duwt: een muur of een obstakel
export const GEBLOKKEERD_EXTRA_S = 0.15; // s: zoveel langer dan de vertraging moeten we duwen voor het een muur heet
export const MAX_DT = 0.1;           // een grotere stap (een hapering) rekenen we niet door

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
export const hostVooruit = (auth, snelheid, rttS = 0) => {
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

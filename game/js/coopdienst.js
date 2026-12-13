// Samen spelen (#1563, besluit eigenaar 13-12: niets is alleen van de host): de rondvlucht en de Kadedienst voor elke speler, naar het
// patroon van treinrijders.js. Wat een gast rijdt of vaart is een voertuig van de host (coopbestuur.js, de host rekent met zijn invoer).
// De dienst zelf is een eigen dienstActiviteit-instantie per gast (activities.js maakGastDienst) op een schaduwwereld waarin de gast
// de speler is: eigen dienststaat, eigen halten en medaille. Het bord van de host blijft stil; de gast krijgt meldingen. Het loon gaat
// via loopbaanVerdien naar zijn eigen kas (bericht 'beloning', loopbaanlive.js) en raakt de loopbaan en het geld van de host niet.
// Zonder three.js en zonder DOM (coopnet.js importeert dit): de instantie komt via zetDienstMaker.
import { lichaamVan } from './coopbestuur.js';
import { bewaakGastWereld, spelerBeeld } from './sidejobwereld.js';
import { wantedVan } from './coopgezocht.js';

export const DIENST_IDS = ['vluchtdienst', 'vaardienst'];
let maak = null;
export const zetDienstMaker = (f) => { maak = typeof f === 'function' ? f : null; };

export const dienstenVan = (world) => world.coopGastDiensten || (world.coopGastDiensten = {});
export const dienstVan = (world, slot) => (world && world.coopGastDiensten ? world.coopGastDiensten[slot] || null : null);

function meldAan(w, slot, tekst, s = 3) {
  const t = String(tekst == null ? '' : tekst).slice(0, 90);
  if (w.coopMeld) w.coopMeld(slot, t);
  else if (w.addMessage) w.addMessage(t, s);
}

const stilInvoer = () => ({ mouse: { dx: 0, dy: 0, locked: false }, lookActive: () => false, isDown: () => false, wasPressed: () => false, consume() {}, reset() {}, axis: () => [0, 0] });

function maakCtx(world, slot, id) {
  const ctx = { slot, id, stop: false, inst: null, w: null };
  const schaduw = Object.create(world);
  schaduw.sideJobOwner = slot;
  schaduw.player = spelerBeeld(lichaamVan(world, slot)); schaduw.lokaalLichaam = schaduw.player;
  schaduw.input = stilInvoer();
  schaduw.addMessage = (t, s = 3) => meldAan(world, slot, t, s);
  schaduw.companion = null;
  schaduw.health = 100; schaduw.pendingRespawn = false;
  ctx.w = bewaakGastWereld(schaduw, world, slot);
  const gast = {
    board: { show() {}, hide() {}, set() {} },                // het bord van de host blijft stil: de gast leest meldingen
    melding: (t) => meldAan(world, slot, t),
    banner: (b) => { meldAan(world, slot, `${b.title}: ${b.reason}`.slice(0, 90)); if (b.reward > 0) meldAan(world, slot, `Loon €${b.reward} (in je eigen kas)`); },
    blok: () => (wantedVan(world, slot) > 0 ? 'Niet nu: eerst de politie kwijt' : ''), // zijn eigen gezocht-niveau, niet dat van de host
    dood: () => { const l = lichaamVan(world, slot); return !l || l.state === 'dead'; },
    stop: () => { const s = ctx.stop; ctx.stop = false; return s; },
  };
  ctx.inst = maak ? maak(id, gast) : null;
  return ctx;
}

// De host: een gast drukt op de starttoets in een voertuig. Welke dienst het is volgt uit zijn voertuig: een Kist is de rondvlucht,
// een rondvaartboot de Kadedienst. Geeft { ok, id? , reden? }.
export function gastDienstStart(world, slot) {
  const nee = (reden) => { meldAan(world, slot, reden); return { ok: false, reden }; };
  if (!(slot >= 1) || !world || !maak) return { ok: false, reden: 'ongeldig' };
  if (dienstVan(world, slot)) return nee('Je dienst loopt al. Backspace stopt hem.');
  const l = lichaamVan(world, slot);
  const v = l && (l.inVehicle || l.inVeh);
  if (!v) return nee('Stap eerst in een Kist of een rondvaartboot.');
  for (const id of DIENST_IDS) {
    const ctx = maakCtx(world, slot, id);
    if (!ctx.inst || !ctx.inst.past(ctx.w)) continue;
    if (!ctx.inst.startNu(ctx.w)) return { ok: false, reden: 'niet gestart' };
    dienstenVan(world)[slot] = ctx;
    return { ok: true, id };
  }
  return nee('Dit voertuig doet geen dienst. Neem de Kist of een rondvaartboot.');
}

export function gastDienstStop(world, slot) {
  const ctx = dienstVan(world, slot);
  if (!ctx) return false;
  ctx.stop = true;
  return true;
}

// De gast valt weg, stapt uit of de sessie stopt: de dienst gaat weg zonder loon.
export function gastDienstWeg(world, slot) {
  const ctx = dienstVan(world, slot);
  if (!ctx) return false;
  try { ctx.inst.quit(ctx.w); } catch (e) { /* een kapotte dienst mag het opruimen niet breken */ }
  delete world.coopGastDiensten[slot];
  return true;
}
export function gastDienstenWeg(world) { for (const s of Object.keys((world && world.coopGastDiensten) || {})) gastDienstWeg(world, Number(s)); }

// Elk beeld op de host.
export function tikGastDiensten(world, dt) {
  const lijst = world && world.coopGastDiensten;
  if (!lijst) return;
  for (const s of Object.keys(lijst)) {
    const ctx = lijst[s];
    if (!lichaamVan(world, Number(s))) { gastDienstWeg(world, Number(s)); continue; }
    try { ctx.inst.tick(dt, ctx.w); } catch (e) { console.error('gastdienst', ctx.id, e); gastDienstWeg(world, Number(s)); continue; }
    if (!ctx.inst.loopt()) delete lijst[s];
  }
}

// Het bericht van de gast: { k: 'dienst', a: 'start' | 'stop' }.
export const dienstEvent = (a) => ({ k: 'dienst', a: a === 'stop' ? 'stop' : 'start' });
export function dienstBericht(world, slot, body) {
  if (!body || body.k !== 'dienst' || !(slot >= 1)) return false;
  if (body.a === 'stop') return gastDienstStop(world, slot);
  if (body.a === 'start') return !!gastDienstStart(world, slot).ok;
  return false;
}

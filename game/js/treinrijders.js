// De treindienst voor elke speler (#1584, besluit eigenaar 13-12: niets is alleen van de host). De trein is wereldtoestand
// voor iedereen gelijk (railway.js, op de host); wie hem bestuurt is een speler met een eigen dienststaat (machinist.js),
// eigen cabine en hendel (traindrive.js) en een eigen invoer. De host (plek 0) blijft de bestaande singleton; een gast
// bestuurt op de host via een schaduwwereld (zoals de bijbanen, sidejobwereld.js): zijn lichaam, zijn toetsen (het bericht
// { k: 'trein', a: 'rij' }), zijn meldingen en zijn loon. Meerdere machinisten tegelijk kan: elk een eigen trein.
// Hier staat alleen de lijm en de wisseling van de staat; de regels blijven in machinistrules.js en railway.js.
import { lichaamVan } from './coopbestuur.js';
import { bewaakGastWereld, spelerBeeld } from './sidejobwereld.js';
import { newCrew, board as crewBoard } from './treincoop.js';

// De rest (traindrive, machinist, railway, stationtravel) komt via zetRijderHaken (treindienststart.js): dit bestand blijft
// zonder THREE en DOM, zodat coopnet.js en de coöp-tests het kunnen laden zonder de hele cabine.
let h = {};
export function zetRijderHaken(x) { h = { ...h, ...(x || {}) }; }

const VRIJ_S = 300; // s: zo lang houdt de dienstregeling afstand van het stuk waar de gast begint (zoals treindienststart.js)
const TOETSEN = new Set(['w', 's', 'a', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'k', 'o', 'g', 'h', 'c', 't', 'e', 'backspace', '1', '2']);
const MAX_TOETSEN = 24;
const TOETS_STIL_S = 1; // s zonder toetsbericht: de vastgehouden toetsen vervallen
const HUD_S = 0.2;      // s tussen twee HUD-berichten naar de gast


export const rijders = (world) => {
  if (!world.coopRijderTreinen) world.coopRijderTreinen = () => Object.values(world.treinRijders || {}).map((c) => c.wereld.trainDriving).filter(Boolean); // meerijden in elke trein die een speler bestuurt (cooptrein.js)
  return world.treinRijders || (world.treinRijders = {});
};
export const rijderVan = (world, slot) => (world && world.treinRijders ? world.treinRijders[slot] || null : null);
export const isRijder = (world, slot) => !!rijderVan(world, slot);

// De invoer van een rijder uit zijn laatste toetsbericht: vasthouden (d) en net ingedrukt (p), zoals input.js het geeft.
function maakInvoer(ctx) {
  return {
    mouse: { dx: 0, dy: 0, locked: false },
    lookActive: () => false,
    isDown: (k) => ctx.toets.has(k),
    wasPressed: (k) => ctx.druk.has(k),
    consume: (k) => { ctx.druk.delete(k); },
    reset: () => { ctx.toets.clear(); ctx.druk.clear(); },
    axis: () => [0, 0],
  };
}

function meldAan(w, slot, tekst, s = 3) {
  const t = String(tekst == null ? '' : tekst);
  if (w.coopMeld) w.coopMeld(slot, t.slice(0, 90));
  else if (w.addMessage) w.addMessage(t, s);
}

function maakCtx(w, slot) {
  const ctx = { slot, laatst: 0, hudSig: '', hudT: 0, toets: new Set(), druk: new Set(), dienst: null, cab: { cab: h.newCab(), insideCam: false, hornAt: -Infinity }, wereld: null };
  const schaduw = Object.create(w);
  schaduw.sideJobOwner = slot;
  schaduw.hoofdWereld = w; // de echte wereld: het loon van wie het spel opende als meerijder (#1565, machinist.js)
  schaduw.player = spelerBeeld(lichaamVan(w, slot)); schaduw.lokaalLichaam = schaduw.player; // hoofdspeler(world) is in deze stap de gast
  schaduw.input = maakInvoer(ctx);
  schaduw.addMessage = (t, s = 3) => meldAan(w, slot, t, s);
  schaduw.companion = null; // de metgezel van de host volgt de host, niet de rijdende gast
  schaduw.trainDriving = null; schaduw.trainWalk = null; schaduw.trainCam = null; schaduw.trainSteal = 0; schaduw.trainControle = null;
  schaduw.health = 100; schaduw.pendingRespawn = false;
  schaduw.coopTreinDeur = false; schaduw.coopTreinWaak = false;
  ctx.wereld = bewaakGastWereld(schaduw, w, slot);
  ctx.schaduw = schaduw;
  return ctx;
}

// Voer fn uit met de staat van deze rijder ingewisseld (dienst en cabine), en wissel de staat van de host daarna terug.
function metStaat(ctx, fn) {
  const hostDienst = h.neemDienstStaat(), hostCab = h.neemCabStaat();
  h.zetDienstStaat(ctx.dienst); h.zetCabStaat(ctx.cab);
  try { return fn(); } finally {
    ctx.dienst = h.neemDienstStaat(); ctx.cab = h.neemCabStaat();
    h.zetDienstStaat(hostDienst); h.zetCabStaat(hostCab);
  }
}

// Een gast vraagt een treindienst vanaf het station waar hij staat (host-kant van { k:'trein', a:'dienst', key }). De host
// controleert zelf of het lichaam van de gast bij de kaartautomaat staat en of de trein klaarstaat; geeft { ok, reden }.
export function gastStartDienst(world, slot, key) {
  const nee = (reden) => { meldAan(world, slot, reden); return { ok: false, reden }; };
  if (!(slot > 0) || typeof key !== 'string') return { ok: false, reden: 'ongeldig' };
  const l = lichaamVan(world, slot);
  if (!l) return { ok: false, reden: 'geen lichaam' };
  if (rijderVan(world, slot)) return nee('Je rijdt al een trein');
  if (l.inVehicle || l.inVeh || l.water || l.state === 'dead') return nee('Stap eerst uit je voertuig');
  const hier = h.stationOptiesBij ? h.stationOptiesBij(l.x, l.y) : null;
  if (!hier) return nee('Ga naar de kaartautomaat van een station');
  const optie = hier.opties.find((o) => o.key === key);
  if (!optie) return nee('Die dienst rijdt hier niet');
  const t = optie.trein;
  if (!t || t.state === 'player' || t.state === 'mission' || (world.trainDriving && world.trainDriving === t)) return nee('De trein staat nu niet klaar. Probeer het straks nog eens.');
  const ctx = maakCtx(world, slot);
  const w = ctx.wereld;
  const r = metStaat(ctx, () => {
    if (h.serviceRunning()) h.endService(w);
    const pl = h.treinPlek(optie);
    Object.assign(t, { c: pl.c, dir: pl.cab, target: optie.idx, v: 0, pv: 0 });
    h.parkTrain(t);
    h.placeTrain(t);
    h.clearTrackFor(t, optie.s - 200, optie.s + 200, w, VRIJ_S);
    t.crew = newCrew(); crewBoard(t.crew, slot); // de gast is de machinist van zijn trein; meerijders volgen als de crew straks wordt opengezet
    h.stapInTrein(w, { t, cab: pl.cab });
    if (h.startDienst(w, t, null) === false) { h.quitTrainDrive(w, true); return false; }
    return true;
  });
  if (!r) { t.crew = null; return nee('Geen dienst vanaf dit perron: kies de andere kant'); }
  l.coopTrein = true;
  rijders(world)[slot] = ctx;
  if (world.coopTreinMeld) world.coopTreinMeld(slot, true, 'machinist', t);
  return { ok: true, trein: t };
}

// Toetsen van een gast: { d: [vastgehouden], p: [net ingedrukt] }, begrensd en alleen bekende toetsen.
export function gastToetsen(world, slot, body) {
  const ctx = rijderVan(world, slot);
  if (!ctx || !body) return false;
  const lees = (a) => (Array.isArray(a) ? a.slice(0, MAX_TOETSEN).map((k) => String(k).toLowerCase()).filter((k) => TOETSEN.has(k)) : []);
  ctx.laatst = world.time || 0;
  ctx.toets = new Set(lees(body.d));
  for (const k of lees(body.p)) ctx.druk.add(k);
  ctx.wereld.input.reset = () => { ctx.toets.clear(); ctx.druk.clear(); };
  return true;
}

// De rijder stopt (uitgestapt, weggevallen, trein of sessie weg): de dienst en cabine van deze speler weg, zijn lichaam los.
export function ruimRijderOp(world, slot, { buiten = true } = {}) {
  const ctx = rijderVan(world, slot);
  if (!ctx) return false;
  metStaat(ctx, () => { if (ctx.wereld.trainDriving) h.quitTrainDrive(ctx.wereld, buiten); h.endService(ctx.wereld); });
  const l = lichaamVan(world, slot); if (l) l.coopTrein = false;
  delete world.treinRijders[slot];
  if (world.coopTreinMeld) world.coopTreinMeld(slot, false, null);
  if (world.coopTreinHud) world.coopTreinHud(slot, null);
  return true;
}
export function ruimAlleRijdersOp(world) { for (const s of Object.keys((world && world.treinRijders) || {})) ruimRijderOp(world, Number(s)); }

// Elke frame op de host (main.js, na updateTrainDriving): de trein van elke rijdende gast met zijn eigen toetsen en staat.
export function tikRijders(world, dt) {
  const lijst = world && world.treinRijders;
  if (!lijst) return 0;
  let n = 0;
  for (const s of Object.keys(lijst)) {
    const slot = Number(s), ctx = lijst[s], l = lichaamVan(world, slot);
    if (!l || l.state === 'dead' || l.health <= 0) { ruimRijderOp(world, slot); continue; }
    if ((world.time || 0) - ctx.laatst > TOETS_STIL_S && ctx.toets.size) ctx.toets.clear(); // geen bericht meer (menu, wegvallende verbinding): de hendel blijft niet hangen
    const klaar = !metStaat(ctx, () => { if (ctx.druk.has('e')) h.rijderGebruik(ctx.wereld); return ctx.wereld.trainDriving ? h.updateTrainDriving(dt, ctx.wereld) : false; });
    ctx.druk.clear();
    if (klaar) { // updateTrainDriving stopte zelf (uitgestapt met E, de trein is weg): alleen de registratie opruimen
      metStaat(ctx, () => h.endService(ctx.wereld));
      l.coopTrein = false;
      delete lijst[s];
      if (world.coopTreinMeld) world.coopTreinMeld(slot, false, null);
      if (world.coopTreinHud) world.coopTreinHud(slot, null);
      continue;
    }
    stuurHud(world, ctx, dt);
    n++;
  }
  return n;
}

// Het cabine-HUD van de rijder naar zijn eigen scherm: hendel, snelheid, volgende halte en de uitslag (machinist.js zet de
// afbeelding op zijn schaduwwereld; de host tekent niets). Alleen bij een wijziging, hoogstens 5 keer per seconde.
function stuurHud(world, ctx, dt, nu = false) {
  ctx.hudT += dt;
  const w = ctx.wereld, v = w.treinHudView || null, u = w.treinHudUitslag || null;
  if (!nu && ctx.hudT < HUD_S) return; // eerst de tijdcontrole: de handtekening kost elk beeld een JSON.stringify (audit 13-12)
  const sig = JSON.stringify([v, u]);
  if (sig === ctx.hudSig) return;
  ctx.hudSig = sig; ctx.hudT = 0;
  if (world.coopTreinHud) world.coopTreinHud(ctx.slot, v ? { ...v, uitslag: u } : null);
}

// O (deuren) of K (waak) van een conducteur: in de trein van de host op de wereld, in de trein van een gast op diens schaduwwereld
// (machinist.js en traindrive.js lezen de vlag op de wereld van hun rijder).
export function zetDeurWaak(world, t, wat) {
  const ctx = Object.values((world && world.treinRijders) || {}).find((c) => c.wereld.trainDriving === t);
  const doel = ctx ? ctx.wereld : world;
  if (wat === 'deur') doel.coopTreinDeur = true; else doel.coopTreinWaak = true;
}

// De dienst van een rijdende gast, alleen lezen (tests, HUD-melding).
export function dienstVanRijder(world, slot) {
  const ctx = rijderVan(world, slot);
  return ctx ? metStaat(ctx, () => h.getService()) : null;
}
export const treinVanRijder = (world, slot) => { const ctx = rijderVan(world, slot); return ctx ? ctx.wereld.trainDriving || null : null; };

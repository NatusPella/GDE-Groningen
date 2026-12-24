// Machinist (#14): drive a stolen or parked train as a stoptrein service. G
// starts the service from the halte, the board shows the speed, the board
// limit, the braking distance and the timetable, Backspace ends it. The rules
// are machinistrules.js, the physics railway.js (state 'player'), the boarding
// and keys traindrive.js. Pays per halte plus a medal bonus (payFor).
import { createBoard, mgThema, key } from './minigamekit.js';
import { driveRange, routePoint, hijackTrain, blokseinenVoor } from './railway.js';
import { dienstVoor, instapHalte, dienstTekst } from './dienstregeling.js'; // het rooster van de dienst (#492)
import { dienstVanLeg } from './trainservice.js'; // #1085: de dienst van de trein van het bord (echt rooster)
import { loopbaanVerdien, loopbaanDeel } from './loopbaanlive.js';
import { metGroepsbonus } from './groepsbonus.js';
import { splitReward, roleOf } from './treincoop.js'; // de crew van de trein en de beloning per lid (#492)
import { registerMusicProbe } from './scenariomusic.js';
import { pushAudioEvent } from './pedgeom.js';
import {
  startService, stepService, abandonService, boardView, doorsOpen, MEDAL_NAMES, STOPPED_V, payFor, wantedNaDienst,
  pressDoors, deadmanFault, bewakingFault, dienstMedaille, dienstPrestatie, conducteurKeuze, pasConducteur,
} from './machinistrules.js';
import { createCabHud, cabView } from './treincabine.js';
import { getSettings } from './settings.js';
import { unlockAchievement } from './achievements.js';
import { nieuweVerkoop, verkoopKaartje, verkoopMelding } from './kaartverkoop.js'; // #1631: kaartjes verkopen aan wie er zonder instapte (solo)
import { cleanDifficulty } from './difficulty.js'; // #800: de dienst volgt de stand van deze speler

const PIEP_S = 2.4; // zo lang is het waarschuwingssignaal van de deuren (trein_deur_piep)
const ACCENT = mgThema('machinist').accent; // één bron voor het HUD-thema: minigamekit.js (#453)
const LINE_SPEED_K = 1.45; // railway.js DRIVE_VMAX_K

let svc = null;
let board = null;
registerMusicProbe('trein', (w) => !!svc && !svc.finished && !!w.trainDriving); // eigen muziek tijdens de dienst (scenariomusic.js)
let hud = null;

// Dienststaat per rijder (#1584): elke speler die een trein bestuurt heeft zijn eigen dienst, bord en cabine-HUD. De host
// (plek 0) gebruikt de variabelen hierboven; treinrijders.js wisselt ze voor een gast in en weer uit rond zijn stap.
export const neemDienstStaat = () => ({ svc, board, hud });
export function zetDienstStaat(st) { svc = st ? st.svc || null : null; board = st ? st.board || null : null; hud = st ? st.hud || null : null; }
// Een gast heeft op het scherm van de host geen bord en geen cabine-HUD: zijn meldingen gaan naar hem (gastWereld).
// Wel een afbeelding van wat het HUD zou tonen, op de schaduwwereld van de gast: treinrijders.js stuurt die naar zijn eigen scherm.
const maakGastHud = (world) => ({
  show() {}, hide() { world.treinHudView = null; world.treinHudUitslag = null; },
  set(v) { world.treinHudView = v; world.treinHudUitslag = null; }, intro() {},
  result(r, pay, abandoned) { world.treinHudUitslag = { r, pay, abandoned: !!abandoned }; },
});
const STIL = { show() {}, hide() {}, set() {}, intro() {}, result() {} };
const isGastRijder = (world) => !!(world && world.gastWereld && world.sideJobOwner > 0);

const HELP_METER = 'Balk: remweg tegenover de afstand tot de halte (rood: nu remmen)';
export const HELP_CAB = `${key('W')}${key('S')} hendel &middot; ${key('K')} waak &middot; ${key('O')} deuren &middot; ${key('G')} dienst &middot; ${key('BACKSPACE')} stoppen`; // #625: de kern; de rest staat in Besturing > Hulp
// #625: de intro blijft binnen het HUD-kaartbudget; de volledige bediening staat in HELP_CAB en Besturing > Hulp.
export const HULP_UITSLAG = `${key('G')} nieuwe dienst &middot; ${key('Backspace')} sluiten`; // de regel onder de uitslag, ook voor het scherm van een gast
const INTRO = `<b>TREIN BESTUREN</b>${key('W')} tractie, ${key('S')} rem, ${key('Spatie')} noodrem. ${key('K')} waakzaamheid, ${key('O')} deuren, ${key('G')} dienst.`;

// The service as the map layer reads it (missionmaplive.js, #180): the halten
// of the timetable with the next one marked, and the track ahead of the train.
// Read only; null when no service runs.
export function getServiceMapState(world) {
  const t = world && world.trainDriving;
  if (!svc || !t || !t.route) return null;
  const stops = svc.plan.map((st, i) => {
    const [x, y] = routePoint(t.route, st.s);
    return { x, y, name: st.name, next: !svc.finished && i === svc.i, done: st.score != null };
  });
  const last = svc.plan.length ? svc.plan[svc.plan.length - 1].s : t.c;
  const route = [];
  const n = 24;
  for (let k = 0; k <= n; k++) {
    const [x, y] = routePoint(t.route, t.c + (last - t.c) * (k / n));
    route.push({ x, y });
  }
  return { stops, route };
}

// De dienst beginnen zonder G te drukken (treindienststart.js: vanaf het station). False als er al een dienst loopt.
export function startDienst(world, t, cab) {
  if (svc && !svc.finished) return false;
  begin(world, t);
  if (cab) cab.introUntil = 0;
  return !!svc;
}

// Alleen lezen, voor de spelbot en de tests.
export const getService = () => svc;
export const serviceRunning = () => !!svc && !svc.finished;

export function endService(world) {
  svc = null;
  const t = world && world.trainDriving;
  if (t) { t.service = false; if (t.crew) t.crew.service = false; }
  if (board) board.hide();
  if (hud) hud.hide();
}

// Samenvatting voor traindrive.js: gaan de deuren open (de hendel gaat dan op nul)?
export const doorsAreOpen = (world) => !!svc && !svc.finished && doorsOpen(svc, world.time);

// De limiet van dit moment in m/s (snelheidsbord, sein en remcurve; 0 zonder dienst), voor de snelheidsbewaking (treincabine.js stepBewaking)
export const dienstLimiet = () => (svc && !svc.finished && svc.limit > 0 ? svc.limit : 0);

export function bewakingHit(world) {
  if (svc && !svc.finished) bewakingFault(svc, world.time);
}

// De waakzaamheidsrem greep in (treincabine.js): een veiligheidsfout in de dienst.
export function deadmanHit(world) {
  if (svc && !svc.finished) deadmanFault(svc, world.time);
}

function begin(world, t) {
  const [lo, hi] = driveRange(t.route);
  // de blokseinen van deze route (#492): de machinist is de host, een gast ziet de trein via de snapshot
  const blok = blokseinenVoor(t);
  // het rooster van vandaag (#492): de eerstvolgende dienst vanaf de halte waar je instapt. Zonder
  // dienst (de dag is op) rekent startService zoals altijd vanaf het instapmoment.
  const dag = world.calendar && Number.isFinite(world.calendar.day) ? world.calendar.day : 1;
  const klok = (Number.isFinite(world.clock) ? ((world.clock % 24) + 24) % 24 : 0) * 3600;
  const dienst = (cab) => {
    const halte = instapHalte(t.route, t.c, cab);
    // de trein van het bord: dezelfde rit, haltes en tijden (met live vertraging) als op het bord; de andere cabine rijdt de verzonnen dienst
    if (t.rit && t.rit.leg && t.rit.leg.dir === cab) { const echt = dienstVanLeg(t.rit.leg, t.rit.tijden, halte ? halte.name : null, dag); if (echt) return echt; }
    return dienstVoor(t.route, cab, dag, klok, { vanaf: halte ? halte.name : null });
  };
  const plan = (cab) => startService({
    stops: t.route.stops, c: t.c, dir: cab, vmax: t.cfg.vmax * LINE_SPEED_K, time: world.time,
    range: [lo + t.halfLen, hi - t.halfLen], storingen: true, zomer: true,
    blokken: blok ? blok.vakken : [], blokPunten: blok ? blok.punten : [],
    dienst: dienst(cab),
    // #800: de medaille- en perrondrempels van deze dienst volgen de stand; Standaard is oud gedrag
    mode: cleanDifficulty(getSettings().difficulty),
  });
  svc = plan(t.cab);
  t.service = true; // een late gast mag niet meer instappen zolang de dienst loopt (#492)
  // geen halte meer voor je (je stapte in bij de kop van de lijn): als de trein stilstaat draai je de cabine om (#436)
  if (svc.finished && t.v < 1) {
    const andere = plan(-t.cab);
    if (!andere.finished) {
      hijackTrain(t, -t.cab);
      svc = andere;
      world.addMessage('Einde van de lijn aan deze kant: je rijdt de andere kant op', 3);
    }
  }
  if (svc.finished) {
    svc = null;
    world.addMessage('Geen halte meer voor je: stap in bij de andere kant van de lijn', 3.5);
    return;
  }
  // een gekaapte trein: als machinist ben je niet langer gezocht voor die kaping (#424)
  const na = wantedNaDienst(world.wanted, world.trainSteal || 0);
  const vergeven = na !== world.wanted;
  if (vergeven) { world.wanted = na; world.wantedDecayTimer = 0; }
  world.trainSteal = 0;
  const wat = svc.dienst ? `Dienst ${dienstTekst(svc.dienst)}: ${svc.plan.length} halten` : `Geen dienst meer vandaag: ${svc.plan.length} halten`;
  world.addMessage(`${wat}, eerst ${svc.plan[0].name}${vergeven ? '. Je staat als machinist genoteerd' : ''}`, 3.5);
  // #670: de conducteur krijgt per dienst één echte keuze (toets 1 of 2); de fooi telt mee in de uitslag.
  svc.conducteur = { keuze: conducteurKeuze(svc.plan.length * 5 + Math.floor(world.time)), gekozen: null, tip: 0, tekst: '' };
  if (svc.conducteur.keuze) {
    const kz = svc.conducteur.keuze;
    world.addMessage(`${kz.vraag} 1: ${kz.opties[0].tekst} · 2: ${kz.opties[1].tekst}`, 6);
  }
}

const STORING_MSG = {
  'sein-rood': 'Sein op rood voor je: stop ervoor',
  'sein-groen': 'Het sein springt op groen',
  'overweg-dicht': 'De slagbomen van de overweg gaan dicht',
  'sein-genegeerd': 'Sein op rood genegeerd: veiligheidsfout',
  'tak-op-spoor': 'Tak op het spoor na de zomerbui: stop ervoor',
  'tak-weg': 'De baanwachter heeft de tak weggehaald: rijden maar',
  'tak-genegeerd': 'Tak op het spoor genegeerd: veiligheidsfout',
  'hitte-beperking': 'Hitte: de rails zetten uit, rustig aan',
  'hitte-te-hard': 'Te hard over het hete spoor: veiligheidsfout',
  'overweg-te-hard': 'Te hard door de overweg: veiligheidsfout',
  early: 'Te vroeg vertrokken van de halte',
};

// De deuren openen of sluiten: met O van de machinist of met de deurvlag van de conducteur (#492).
function deuren(world, t) {
  if (!svc || svc.finished) world.addMessage('De deuren gaan open bij een halte in een dienst: druk eerst {G}', 2.5);
  else {
    const r = pressDoors(svc, { time: world.time, v: t.v });
    world.addMessage(r.msg, 2);
  }
}

// De beloning van een dienst (#492): de gastheer houdt zijn eigen loopbaanVerdien-bedrag, elk crewlid (conducteur en
// passagiers) krijgt het volle bedrag en de XP in zijn eigen geld en loopbaan. Eén coopDeel per dienst, met de slots uit
// treincoop.splitReward zonder de gastheer; wie niet in de crew zit krijgt niets. Geeft het bedrag van de gastheer.
export function dienstBeloning(world, pay, xp = 0) {
  if (isGastRijder(world)) { // #1584: de gast die zelf rijdt krijgt het volle bedrag en de XP in zijn eigen spel; de host niets
    const slot = world.sideJobOwner | 0;
    const crew = world.trainDriving && world.trainDriving.crew;
    const slots = [...new Set([slot, ...(crew ? Object.keys(splitReward(crew, pay)).map(Number).filter((q) => q > 0) : [])])]; // de gast en zijn meerijders
    const opener = !!(crew && roleOf(crew, 0)); // wie het spel opende rijdt mee: hij krijgt hetzelfde bedrag in zijn eigen geld (#1565)
    const bonus = metGroepsbonus(pay, slots.length + (opener ? 1 : 0));
    if (opener && bonus > 0 && world.hoofdWereld) loopbaanVerdien(world.hoofdWereld, 'trein', bonus, { xp, n: 0, uniek: null, deel: false });
    if (!(bonus > 0) || !world.coopDeel) return 0;
    world.coopDeel(bonus, { ...loopbaanDeel('trein', bonus, xp), slots });
    return bonus;
  }
  const crew = world && world.trainDriving && world.trainDriving.crew;
  const slots = crew ? Object.keys(splitReward(crew, pay)).map(Number).filter((s) => s !== 0) : [];
  const aantal = 1 + slots.length; // de machinist + de crew (#492)
  const payBonus = metGroepsbonus(pay, aantal); // 1+1=3: meer crew, meer loon per persoon
  const betaald = loopbaanVerdien(world, 'trein', payBonus, { xp, n: 0, uniek: pay > 0 ? 'machinist' : null, deel: false });
  if (betaald > 0 && slots.length && world.coopDeel) world.coopDeel(betaald, { ...loopbaanDeel('trein', payBonus, xp), slots });
  return betaald;
}

// Called by traindrive.js each frame while the player drives t, after the
// controls are read into t.ctl. cab: de hendel (treincabine.js).
export function updateMachinist(dt, world, t, cab) {
  const input = world.input;
  // #670: het antwoord van de conducteur op de keuze van deze dienst (1 of 2), één keer.
  if (svc && svc.conducteur && !svc.conducteur.gekozen && svc.conducteur.keuze) {
    for (const toets of ['1', '2']) {
      if (!input.wasPressed(toets)) continue;
      input.consume(toets);
      const optie = svc.conducteur.keuze.opties[Number(toets) - 1];
      const keuze = pasConducteur(svc.conducteur.keuze, optie && optie.id);
      if (keuze.ok) { svc.conducteur.gekozen = optie.id; svc.conducteur.tip = keuze.tip; svc.conducteur.tekst = keuze.tekst; world.addMessage(keuze.tekst, 3.5); }
      break;
    }
  }
  // #1631: kaartjes verkopen bij een halte met open deuren (toets 3); elk kaartje houdt de deuren langer open
  if (svc && !svc.finished && input.wasPressed('3')) {
    input.consume('3');
    const r = verkoopKaartje(svc.verkoop, svc, world.time, doorsOpen(svc, world.time));
    if (r.msg) world.addMessage(r.msg, 2.5);
  }
  if (!board) board = isGastRijder(world) ? STIL : createBoard('machinist');
  if (!hud) hud = isGastRijder(world) ? maakGastHud(world) : createCabHud();
  const vmaxV = t.cfg.vmax * LINE_SPEED_K;
  if (input.wasPressed('g')) {
    input.consume('g');
    if (!svc || svc.finished) { begin(world, t); cab.introUntil = 0; }
  }
  if (input.wasPressed('backspace') && svc) {
    input.consume('backspace');
    if (!svc.finished) abandonService(svc);
    else endService(world);
  }
  const gastDeur = !!world.coopTreinDeur; // O van de conducteur in de trein van de gastheer (#492)
  if (gastDeur) world.coopTreinDeur = false;
  if (input.wasPressed('o')) {
    input.consume('o');
    deuren(world, t);
  } else if (gastDeur) deuren(world, t);
  t.doorsOpen = !!svc && !svc.finished && doorsOpen(svc, world.time); // de deuren in het binnenste (treininterieur.js)
  if (hud) hud.show();
  if (hud) hud.intro(cab && cab.introUntil > world.time && !cab.since ? INTRO : '');
  if (!svc) {
    board.hide();
    if (hud) hud.set(cabView(cab, t.v, null, vmaxV), HELP_CAB);
    return;
  }
  if (!svc.finished) {
    // doors are open: the train stands
    if (doorsOpen(svc, world.time)) { t.ctl.throttle = false; t.ctl.power = 0; }
    const blok = svc.blokken.length ? blokseinenVoor(t) : null; // de bezetting van de vakken, elke frame (#492)
    const events = stepService(svc, dt, { c: t.c, v: t.v, time: world.time, emergency: t.ctl.emergency, nose: t.c + svc.dir * t.halfLen, treinen: blok ? blok.treinen : undefined });
    for (const e of events) {
      if (e.kind === 'stopped') { svc.verkoop = nieuweVerkoop(e.stop); const vm = verkoopMelding(svc.verkoop); if (vm) world.addMessage(vm, 4); }
      if (e.kind === 'stopped' || e.kind === 'missed') world.addMessage(svc.flash, 3);
      else if (STORING_MSG[e.kind]) world.addMessage(STORING_MSG[e.kind], 3);
    }
    // korte geluidjes (stings.js): aankomst op een halte, en de deuren sluiten en de trein vertrekt
    if (events.some((e) => e.kind === 'stopped')) pushAudioEvent(world, { kind: 'sting', name: 'halte' });
    const deurenOpen = doorsOpen(svc, world.time);
    if (svc.deurenWasOpen && !deurenOpen && !svc.finished) pushAudioEvent(world, { kind: 'sting', name: 'trein_vertrek' });
    // de opnames van de treindeuren (sfx/samples.js, #460) volgen de deurstatus (doorsOpen): open bij het openen, het
    // waarschuwingssignaal in de laatste PIEP_S s voor het automatisch sluiten, dicht bij het dichtgaan (de schuifdeur
    // in treininterieur.js volgt dezelfde status, met een zachte beweging van een kleine seconde)
    if (!svc.deurenWasOpen && deurenOpen) { svc.deurPiep = false; pushAudioEvent(world, { kind: 'sample', key: 'trein_deur_open' }); }
    else if (deurenOpen && !svc.deurPiep && svc.doorsUntil - world.time <= PIEP_S) { svc.deurPiep = true; pushAudioEvent(world, { kind: 'sample', key: 'trein_deur_piep' }); }
    if (svc.deurenWasOpen && !deurenOpen && !svc.finished) pushAudioEvent(world, { kind: 'sample', key: 'trein_deur_dicht', delay: 0.15 });
    svc.deurenWasOpen = deurenOpen;
  }
  const v = boardView(svc, { v: t.v, time: world.time });
  if (v.done) {
    const r = svc.result;
    if (!svc.paid) {
      svc.paid = true;
      const pay = payFor(r, svc.abandoned) + (svc.conducteur && svc.conducteur.gekozen ? svc.conducteur.tip | 0 : 0);
      // #670: de uitslag van de dienst in één medaille (op tijd, veilig, alle halten), naast de bestaande beloning.
      const dm = dienstMedaille({ gemiddelde: r.score, halten: r.stops, opTijd: r.punct, veilig: r.veilig, fouten: r.faults }, svc.mode);
      r.dienstMedaille = dm.naam;
      const pr = dienstPrestatie(dm, svc.abandoned); if (pr && !isGastRijder(world)) unlockAchievement(world, pr);   // van de machinist, in zijn eigen spel; de crew niet
      const betaald = dienstBeloning(world, pay, pay > 0 ? Math.round(r.made * 4 + r.medal * 8) : 0); // samen spelen (#365), loopbaan (#381), elk crewlid (#492)
      t.service = false; if (t.crew) t.crew.service = false; // de dienst is klaar: een gast mag weer instappen (#492); ook de crew, anders weigert board() hem voor altijd
      svc.pay = betaald;
      if (betaald > 0) world.addMessage(`Dienst betaald: €${betaald}${r.reizigers ? `, met ${r.reizigers} reizigers` : ''} · ${dm.naam}`, 3);
      else if (dm.index > 0) world.addMessage(`${dm.naam}: ${dm.tekst}`, 3);
    }
    board.hide();
    if (hud) {
      hud.set(cabView(cab, t.v, null, vmaxV), HELP_CAB);
      hud.result({ ...r, medalName: MEDAL_NAMES[r.medal] }, svc.pay || 0, svc.abandoned, `${key('G')} nieuwe dienst &middot; ${key('Backspace')} sluiten`);
    }
    return;
  }
  board.show();
  board.set({
    row: `<b>Dienst ${svc.i + 1}/${svc.plan.length}</b>`, // #625: de dienst, niet het volgende station (dat staat in de cabine)
    cells: v.cells,
    extra: `${svc.dienst ? `<span>${dienstTekst(svc.dienst)}</span> ` : ''}<span>Reizigers <b>${v.reizigers}</b></span>${v.bloksein ? ` <span>Bloksein <b>${v.bloksein}</b></span>` : ''}${v.lastStop ? ` <span>${v.lastStop.name}: <b>${v.lastStop.alight}</b> uit, <b>${v.lastStop.board}</b> in</span>` : ''}`,
    meter: { v: Math.min(1, v.brakeFrac), color: v.brakeFrac > 0.9 ? 'var(--mk-danger, #d93f3f)' : v.brakeFrac > 0.7 ? 'var(--mk-mission, #e8c93a)' : 'var(--mk-ok, #3fc97a)' }, // #625: status via de tokens
    flash: v.tooFast ? 'Te hard: rem af' : (v.storing || v.flash), // #625: deuren staan in de cabine, niet dubbel op de dienstbalk
    bad: v.tooFast || v.bad || !!v.storing,
    help: HELP_METER,
  });
  if (hud) hud.set(cabView(cab, t.v, v, vmaxV), HELP_CAB);
}


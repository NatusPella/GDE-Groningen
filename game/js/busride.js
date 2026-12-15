// Een lijnrit als toestandsmachine (#15): de bus volgt een busroutes.js-lijn
// langs de haltes volgens de dienstregeling van busservice.js. Puur: update()
// krijgt alleen positie, snelheid en dt, en geeft gebeurtenissen terug die de
// bijbaan (sidejob_lijn.js) in meldingen en geld omzet. Tests: scripts/busride_test.mjs.

import { STOP_RADIUS, DWELL } from './busroutes.js';
import { HALTE } from './busstop.js';
import { buildTimetable, punctuality, holdSeconds, stopExchange, tripScore, halteOordeel, CAPACITY, CRUISE } from './busservice.js';
import { makeTevredenheid, stepTevredenheid, stoot, deurenOpen, deurenDicht } from './busbestuur.js';
import { uitslagUitPunten } from './simdienst.js';

const STOP_SPEED = 1.5;     // m/s: zo langzaam moet de bus staan om te halteren
const BOARD_TIME = 3;       // s minimaal halteren
const LATE_FAIL = 75;       // s: zo ver achter dat de rit mislukt
const HARD_BRAKE = 6;       // m/s snelheidsverlies per stap dat als harde rem telt

// golf4-g1 (audit bus G3): de stop telde vanaf 14 m van de paal, de voordeur deed er niet toe. Nu meten we bij het openen van de deuren hoe ver
// de paal van zijn plek langs de bus ligt (de AI stopt het midden van de bus HALTE.VOORUIT voorbij de paal, dan staat de voordeur ernaast):
// binnen 2 m is "Mooi voor de deur" en geeft een kleine bonus in de tevredenheid. Puur: een bus met x, y en angle en de plek van de paal.
export const VOORDEUR_MARGE_M = 2;
export const VOORDEUR_BONUS = 4;
export function voordeurFout(bus, paal, vooruit = HALTE.VOORUIT) {
  if (!bus || !paal || !Number.isFinite(bus.angle)) return null;
  const langs = (paal.x - bus.x) * Math.cos(bus.angle) + (paal.y - bus.y) * Math.sin(bus.angle); // negatief: de paal ligt achter het midden
  return Math.abs(langs + vooruit);
}

// Een stuk van de lijn: ritlengte in haltes (max) vanaf halte `first` in rijrichting;
// een lijn van 40 km hoeft niet in één bijbaanrit. De tijden beginnen weer bij 0.
function sliceTable(table, first = 0, max = Infinity) {
  const rows = table.slice(first, first + max);
  const t0 = rows.length ? rows[0].arrive : 0;
  return rows.map((r) => ({ ...r, arrive: r.arrive - t0, depart: r.depart - t0 }));
}

// Waar en welke kant op een rit begint voor een bus op (x, y): de dichtstbijzijnde
// halte, richting de kant met de meeste haltes voor je. Geeft { dir, first } voor makeRide.
export function planRide(line, x, y) {
  const st = line.stops;
  let i = 0, best = Infinity;
  st.forEach((p, k) => { const d = Math.hypot(p.x - x, p.y - y); if (d < best) { best = d; i = k; } });
  const dir = st.length - 1 - i >= i ? 1 : -1;
  return { dir, first: dir > 0 ? i : st.length - 1 - i };
}

export function makeRide(line, { dir = 1, rng = Math.random, demand = 1, first = 0, max = Infinity } = {}) {
  return {
    line, dir, rng, demand,
    table: sliceTable(buildTimetable(line, { dir }), first, max),
    next: 1,              // index in table van de volgende halte
    t: 0, phase: 'drive', dwellLeft: 0, onBoard: 0, passengers: 0,
    deltas: [], hardBrakes: 0, prevSpeed: 0, earlyFlag: false, done: false, failed: null,
    tevreden: makeTevredenheid(), nextEx: null, request: false, requestT: 0, // de volgende halte vooraf geworpen en de halteknop (#444)
    doorsOpened: false, pendingEx: null, boardLeft: 0, final: false, skipped: 0, oordelen: [],
  };
}

// De dienst overnemen van een bus die al rijdt (#396): de rit begint bij de halte die de bus net voorbij is,
// met reizigers aan boord, en de eerstvolgende halte is het doel. s = boogafstand van de bus op de lijn,
// dir = rijrichting. De klok loopt mee met wat de bus al van het stuk tussen de haltes heeft gereden, zodat
// hij niet te vroeg of te laat begint. null als er geen halte meer vooruit ligt.
export function takeOverRide(line, { dir = 1, s = 0, rng = Math.random, demand = 1, max = Infinity } = {}) {
  const full = buildTimetable(line, { dir });
  const nxt = full.findIndex((r) => (dir > 0 ? r.s > s + 1 : r.s < s - 1));
  if (nxt < 0) return null;
  const first = Math.max(0, nxt - 1);
  const ride = makeRide(line, { dir, rng, demand, first, max });
  if (ride.table.length < 2) return null;
  const done = dir > 0 ? s - full[first].s : full[first].s - s; // m voorbij de vorige halte (kan negatief zijn: nog voor de eerste)
  ride.next = 1;
  ride.phase = 'drive';
  ride.t = DWELL + done / CRUISE;
  ride.onBoard = Math.min(CAPACITY, Math.round((6 + 14 * rng()) * demand));
  ride.passengers = 0; // alleen wie na de overname instapt telt voor het loon
  return ride;
}

// De dienst van een bus overnemen (#396): in de rijrichting van de bus, en aan het eind van de lijn keer je om en rijd
// je de dienst terug, net als de machinist bij de trein (#424). Geeft { ride, dir, keer } of null als er niets te rijden
// is. Pure variant van wat sidejob_lijn.js bij het overnemen doet; tests: scripts/busride_test.mjs.
export function takeOverService(line, opts = {}) {
  const { dir = 1, s = 0, rng, demand, max } = opts;
  const ride = takeOverRide(line, { dir, s, rng, demand, max });
  if (ride) return { ride, dir, keer: false };
  const terug = takeOverRide(line, { dir: -dir, s, rng, demand, max });
  return terug ? { ride: terug, dir: -dir, keer: true } : null;
}

export function rideStop(ride) { return ride.table[ride.next] || null; }

export function stopPos(ride, row) {
  const st = ride.dir > 0 ? ride.line.stops : [...ride.line.stops].reverse();
  const s = st[row.index];
  return { x: s.x, y: s.y };
}

// Eerste halte: het begin van de rit, passagiers stappen in.
export function startRide(ride) {
  const ex = stopExchange(ride.rng, { index: 0, count: ride.table.length, onBoard: 0, demand: ride.demand });
  ride.onBoard = ex.board;
  ride.passengers += ex.board;
  ride.phase = 'dwell';
  ride.dwellLeft = BOARD_TIME;
  ride.doorsOpened = true; // bij de start stappen de reizigers vanzelf in; daarna sluit de bestuurder de deuren
  ride.boardLeft = 0;
  return [{ type: 'board', stop: ride.table[0], board: ex.board, alight: 0 }];
}

// Wat er bij de volgende halte gebeurt wordt vooraf geworpen: wie wil uitstappen drukt onderweg op de halteknop.
function planNext(ride) {
  ride.nextEx = stopExchange(ride.rng, { index: ride.next, count: ride.table.length, onBoard: ride.onBoard, demand: ride.demand });
  ride.request = false;
  ride.requestT = ride.t + 2 + 6 * ride.rng();
}

// Eén beeld. bus = { x, y, speed, doors?, tailgate? }. Met doors (de bediening van busbestuur.js) bedient de speler de
// deuren zelf: in- en uitstappen gebeurt pas als ze open staan en de bus vertrekt pas als ze dicht zijn (#444).
// Zonder doors (de oude, automatische deuren) blijft alles zoals het was. Geeft een lijst gebeurtenissen.
export function updateRide(ride, bus, dt) {
  const ev = [];
  if (ride.done || ride.failed) return ev;
  const manual = !!bus.doors;
  if (!Number.isFinite(dt) || dt < 0) dt = 0; // verfijning 22-11: een NaN-dt of NaN-snelheid liet de rit nooit meer bij een halte stoppen
  ride.t += dt;
  const sp = Math.abs(bus.speed) || 0;
  if (ride.prevSpeed - sp > HARD_BRAKE && ride.prevSpeed > 6) { ride.hardBrakes++; ev.push({ type: 'hardbrake' }); }
  ride.prevSpeed = sp;
  for (const e of stepTevredenheid(ride.tevreden, { speed: bus.speed, dt, tailgate: !!bus.tailgate, onBoard: ride.onBoard })) ev.push(e);
  const row = ride.phase === 'dwell' ? ride.table[ride.next - 1] : rideStop(ride);
  if (ride.phase === 'drive') {
    if (!ride.nextEx) planNext(ride);
    if (!ride.request && ride.nextEx.alight > 0 && ride.t >= ride.requestT) { ride.request = true; ev.push({ type: 'request', stop: row }); }
    const p = stopPos(ride, row);
    if (Math.hypot(p.x - bus.x, p.y - bus.y) < STOP_RADIUS && sp < STOP_SPEED) {
      const delta = ride.t - row.arrive;
      ride.deltas.push(delta);
      const last = ride.next === ride.table.length - 1;
      const ex = ride.nextEx;
      ride.nextEx = null;
      ride.request = false;
      const pun = punctuality(delta);
      ev.push({ type: 'arrive', stop: row, delta, state: pun.state, board: ex.board, alight: ex.alight, last, manual });
      if (delta > LATE_FAIL) { ride.failed = 'laat'; ev.push({ type: 'fail', why: 'te laat' }); return ev; }
      if (manual) {
        // eerst de deuren open: dan pas stapt iemand in of uit
        ride.pendingEx = ex;
        ride.doorsOpened = false;
        ride.final = last;
        ride.boardLeft = 0;
        ride.phase = 'dwell';
        ride.next++;
        ride.dwellLeft = last ? 0 : Math.max(BOARD_TIME, holdSeconds(row, ride.t));
        ride.earlyFlag = false;
        return ev;
      }
      ride.onBoard += ex.board - ex.alight;
      ride.passengers += ex.board;
      if (last) { ride.done = true; ride.score = tripScore({ passengers: ride.passengers, deltas: ride.deltas, hardBrakes: ride.hardBrakes, satisfaction: ride.tevreden.sat }); ev.push({ type: 'done', score: ride.score }); return ev; }
      ride.phase = 'dwell';
      ride.next++;
      ride.dwellLeft = Math.max(BOARD_TIME, holdSeconds(row, ride.t));
      ride.earlyFlag = false;
    }
    return ev;
  }
  // halteren: wachten tot de bus mag vertrekken
  ride.dwellLeft = Math.max(0, ride.dwellLeft - dt);
  if (manual) {
    if (!ride.doorsOpened) {
      if (deurenOpen(bus.doors)) {
        const ex = ride.pendingEx || { board: 0, alight: 0 };
        ride.pendingEx = null;
        ride.doorsOpened = true;
        ride.onBoard += ex.board - ex.alight;
        ride.passengers += ex.board;
        const kneel = !!(bus.doors.kneelWant || bus.doors.kneelAmt > 0.5) && ex.board + ex.alight > 0;
        ride.boardLeft = ex.board + ex.alight > 0 ? BOARD_TIME * (kneel ? 0.7 : 1) : 1;
        if (kneel) stoot(ride.tevreden, 3); // een lage instap is prettig
        const fout = voordeurFout(bus, stopPos(ride, row));
        const voordeur = fout != null && fout <= VOORDEUR_MARGE_M;
        if (voordeur) stoot(ride.tevreden, VOORDEUR_BONUS);
        const oordeel = halteOordeel({ delta: ride.deltas.length ? ride.deltas[ride.deltas.length - 1] : 0, voordeur, kneel }); // #1631 G2: het oordeel van deze halte
        ride.oordelen.push(oordeel.cijfer);
        ev.push({ type: 'doorsopen', stop: row, board: ex.board, alight: ex.alight, last: ride.final, kneel, voordeur, oordeel });
        if (ride.final) {
          ride.done = true;
          ride.score = tripScore({ passengers: ride.passengers, deltas: ride.deltas, hardBrakes: ride.hardBrakes, satisfaction: ride.tevreden.sat });
          ev.push({ type: 'done', score: ride.score });
        }
      } else if (sp > 3) {
        // weggereden zonder de deuren te openen: de reizigers blijven staan
        ride.pendingEx = null;
        ride.doorsOpened = true;
        ride.skipped++;
        stoot(ride.tevreden, -15);
        ev.push({ type: 'skipped', stop: row });
        if (ride.final) {
          // de eindhalte voorbij zonder uitstappers: de rit telt als gereden, de reizigers zitten er nog in
          ride.done = true;
          ride.score = tripScore({ passengers: ride.passengers, deltas: ride.deltas, hardBrakes: ride.hardBrakes, satisfaction: ride.tevreden.sat });
          ev.push({ type: 'done', score: ride.score });
          return ev;
        }
        ride.phase = 'drive';
      }
      return ev;
    }
    ride.boardLeft = Math.max(0, ride.boardLeft - dt);
    if (sp > 3 && ride.dwellLeft > 0 && !ride.earlyFlag) {
      ride.earlyFlag = true;
      ride.deltas.push(-60);
      ev.push({ type: 'early', stop: row });
    }
    if (sp > 3 || (ride.dwellLeft <= 0 && ride.boardLeft <= 0 && deurenDicht(bus.doors))) ride.phase = 'drive';
    if (ride.phase === 'drive' && !ride.earlyFlag) ev.push({ type: 'depart', stop: row, next: rideStop(ride) });
    return ev;
  }
  if (sp > 3 && ride.dwellLeft > 0 && !ride.earlyFlag) {
    // weggereden voor de tijd: telt als te vroeg
    ride.earlyFlag = true;
    ride.deltas.push(-60);
    ev.push({ type: 'early', stop: row });
  }
  if (ride.dwellLeft <= 0 || sp > 3) ride.phase = 'drive';
  if (ride.phase === 'drive' && !ride.earlyFlag) ev.push({ type: 'depart', stop: row, next: rideStop(ride) });
  return ev;
}

// --- de bus in de gedeelde dienstvorm (#444) ---------------------------------------------
// De regels blijven in busride.js, busservice.js en busbestuur.js staan; dit is de schil
// waarmee de HUD en het loopbaanscherm elke sim op dezelfde manier lezen als de trein, het
// vliegtuig en het schip (simdienst.js).
export function maakBusdienst(line, opts = {}) {
  const ride = makeRide(line, opts);
  return { ride, start: startRide(ride) };
}

// 0 tot 1: de gehaalde halten van de dienstregeling.
export function busVoortgang(ride) {
  if (!ride) return 0;
  if (ride.done) return 1;
  const n = ride.table.length - 1;
  return n > 0 ? Math.max(0, Math.min(1, (ride.next - 1) / n)) : 1;
}

// Punten en medaille uit de score van de rit: punctualiteit (55), tevredenheid (30) en een
// zachte rit (15). Zonder tevredenheid (een oude, automatische rit) telt 80 als norm.
export function busUitslag(ride) {
  if (!ride || !ride.score) return null;
  const s = ride.score;
  const sat = s.satisfaction != null ? s.satisfaction : 80;
  const punten = 55 * s.share + 30 * sat / 100 + 15 * s.smooth;
  return uitslagUitPunten('bus', punten, {
    naam: 'Lijndienst', gehaald: ride.done ? ride.table.length - 1 : ride.next - 1, totaal: ride.table.length - 1,
    punctueel: Math.round(s.share * 100), veilig: Math.round(s.smooth * 100),
    tevredenheid: s.satisfaction, loon: s.pay, perfect: !!s.perfect,
    haltecijfers: ride.oordelen ? [...ride.oordelen] : [], gemist: ride.skipped || 0, klaar: !!ride.done, mislukt: ride.failed || null, afgebroken: false,
  });
}

// Wat de HUD van één beeld nodig heeft (geen opmaak, alleen cijfers).
export function busStand(ride) {
  if (!ride) return null;
  const row = ride.done || ride.failed ? null : (ride.phase === 'dwell' ? ride.table[ride.next - 1] : rideStop(ride));
  return {
    vervoer: 'bus', naam: 'Lijndienst', voortgang: busVoortgang(ride),
    volgende: row ? row.name : null, gehaald: ride.next - 1, totaal: ride.table.length - 1,
    tevredenheid: Math.round(ride.tevreden.sat), opgestapt: ride.passengers,
    klaar: !!ride.done, mislukt: ride.failed || null,
  };
}

// De uitslag van een lijndienst als één regel voor de bijbaankaart (#1631, G1): medaille, gehaalde halten, gemiddeld halte-oordeel en gemiste halten.
// Samen spelen: van de chauffeur; het hulpje en de meerijders krijgen hun eigen loon via het bestaande busCoopBetaal, niet via deze regel.
export function busUitslagTekst(ride) {
  const u = busUitslag(ride);
  if (!u) return '';
  const c = u.haltecijfers;
  const gem = c.length ? Math.round((c.reduce((a, b) => a + b, 0) / c.length) * 10) / 10 : null;
  const delen = [u.medaille > 0 ? 'Medaille: ' + String(u.medailleNaam).toLowerCase() : 'Geen medaille', `${u.gehaald} van ${u.totaal} halten`];
  if (gem != null) delen.push(`halte-oordeel gemiddeld ${String(gem).replace('.', ',')}`);
  if (u.gemist) delen.push(`${u.gemist} gemist`);
  return `Uitslag: ${delen.join(', ')}.`;
}

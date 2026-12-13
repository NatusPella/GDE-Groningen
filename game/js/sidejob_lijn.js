// Bijbaantje: lijndienst op een echte buslijn uit de data (busroutes.js), met
// verzonnen lijnnaam en haltenamen. Haltes aflopen volgens de dienstregeling,
// niet te vroeg weg en niet te laat. De ritlogica staat in busride.js.

import { getBusLines } from './vehicle.js';
import { accentVan } from './sidejobprofiel.js';
import { startAt, nearestLine } from './busroutes.js';
import { spawnJobVehicle, pick } from './sidejobkit.js';
import { queueHalte } from './haltefiguren.js';
import { pushAudioEvent } from './pedgeom.js';
import { makeRide, planRide, startRide, takeOverService, updateRide, rideStop, stopPos } from './busride.js';
import { project, makeRunner } from './busroutes.js';
import { busCoopStart, busCoopTik, busCoopBetaal, busCoopInstap, busCoopTeVroeg } from './coopbus.js';
import { nieuweHalte, zieVertrek } from './buscoop.js';
import { makeBediening, voorligger, kleeft, stoot, waardering, tevredenWoord, ritPunten, teVroegTekst } from './busbestuur.js';
import { lijnBasis, lijnPrestatie } from './lijnloon.js';
import { unlockAchievement } from './achievements.js';
import { drukteVoorUur } from './busservice.js';
import { weekdayOf } from './calendar.js';

const COACH = { name: 'bus', len: 11.5, wid: 2.55, maxSpeed: 22, accel: 2.6, brake: 9, turnRate: 1.1, color: '#2e8b6a' };

// De rit hangt aan de bediening voor het HUD (halteknop, tevredenheid), maar niet in een save of momentopname.
const koppelRit = (b, ride) => Object.defineProperty(b, 'ride', { value: ride, writable: true, configurable: true, enumerable: false });

// #1631 (G12): de drukte van dit uur en deze dag; de bus is van wie hem rijdt, elke speler start zijn eigen dienst
const drukteNu = (w) => drukteVoorUur(w && w.clock, [0, 6].includes(weekdayOf(w && w.calendar && Number.isFinite(w.calendar.day) ? w.calendar.day : 1)));
const MAX_STOPS = 8; // haltes per rit: een lijn van 40 km hoeft niet in één keer

const WORDS = {
  hardbrake: ['Voorzichtig remmen, de passagiers vallen om!', 'Rustig aan, staan ze niet allemaal?'],
  klever: ['Niet zo dicht op je voorganger, de reizigers worden er zenuwachtig van.', 'Geef wat ruimte: kleven is voor stroopwafels.'],
};

export default {
  id: 'lijn',
  name: 'Noorderspoor streekbus',
  color: accentVan('lijn'),
  glyph: 'bezorger',
  boss: 'Dienstleider Noorderspoor',
  vehicleWord: 'de streekbus',
  tempo: false, // a timetable: being early is no virtue, so no tempo bonus (sidejobfeel.js)
  blurb: 'Een buslijn rijden volgens de dienstregeling',
  tagline: 'Halteren, wachten op de tijd, op tijd aankomen.',
  intro: [
    'Welkom bij Noorderspoor. Je rijdt een hele lijn, halte na halte.',
    'Te vroeg weg mag niet: wacht op de tijd. Te laat is erger.',
    'Rem zacht: de passagiers staan.',
  ],
  sikkom: (c) => `Streekbuschauffeur rijdt ${c.streak} ritten volgens de dienstregeling, reizigers verbijsterd`,

  anchor(map) {
    const lines = getBusLines();
    if (!lines.length) return null;
    const l = lines[0];
    const p = startAt(l, l.stops[0].s, 1);
    return { x: p.x, y: p.y };
  },

  start(c) {
    // de dienst overnemen van de bus waar je al in zit (busboard3d.js, #396): die bus, die lijn, die richting
    const tk = c.takeover;
    if (tk && tk.halte) {
      // een dienst vanaf een halte (ovmissie.js): de bus staat bij die halte klaar, de rit begint daar in de gekozen richting
      const { line, dir, index } = tk.halte;
      const p = startAt(line, line.stops[index].s, dir);
      const v = spawnJobVehicle(c.world, p.x, p.y, { kind: 'bus', model: COACH, angle: p.angle });
      if (!v) return 'Geen bus beschikbaar';
      c.data.line = line;
      c.data.halte = tk.halte;
      c.vehicle = v;
      return true;
    }
    if (tk) {
      const s = project(tk.line, tk.vehicle.x, tk.vehicle.y).s;
      const dienst = takeOverService(tk.line, { dir: tk.dir, s, max: MAX_STOPS, demand: drukteNu(c.world) });
      if (!dienst) return 'Deze bus staat bij de eindhalte: hier begint geen dienst meer';
      if (dienst.keer) {
        // aan het eind van de lijn: de bus keert om en rijdt de dienst terug (#424, #396). De bus-AI (en dus het bord en
        // het haltescherm) gaat mee de andere kant op; hij staat stil zolang jij rijdt (vehicle.js).
        c.data.keer = true;
        tk.vehicle.busRun = makeRunner(tk.line, s, dienst.dir);
      }
      c.data.line = tk.line;
      c.data.pending = dienst.ride;
      c.vehicle = tk.vehicle;
      return true;
    }
    const lines = getBusLines();
    if (!lines.length) return 'Geen buslijn in de buurt';
    const line = nearestLine(lines, c.spot.x, c.spot.y, 3000) || lines[0];
    c.data.line = line;
    const plan = planRide(line, c.spot.x, c.spot.y);
    const p = startAt(line, line.stops[plan.dir > 0 ? plan.first : line.stops.length - 1 - plan.first].s, plan.dir);
    const v = spawnJobVehicle(c.world, p.x, p.y, { kind: 'bus', model: COACH, angle: p.angle });
    if (!v) return 'Geen bus beschikbaar';
    c.vehicle = v;
    return true;
  },

  needsVehicle: () => true,

  round(c) {
    const d = c.data;
    if (d.pending) {
      // eerste ronde na een overname: de rit loopt al, er stapt niemand in bij de start
      d.ride = d.pending;
      d.pending = null;
      c.vehicle.rideLine = { line: d.line, dir: d.ride.dir };
      c.vehicle.busBediend = c.vehicle.busBediend || makeBediening(); // deuren (O) en kneel (K) bedien je zelf (#444)
      koppelRit(c.vehicle.busBediend, d.ride);
      busCoopStart(c.world, c.vehicle, 0, c.owner | 0); // samen rijden: wie er aan boord zit doet mee (coopbus.js, #444)
      const nu = rideStop(d.ride), last = d.ride.table[d.ride.table.length - 1];
      const mee = d.ride.onBoard; // reizigers die al in de bus zaten (#396): ze blijven zitten en tellen niet voor het loon
      c.timeLeft = last.arrive - d.ride.t + 120;
      c.msg(`${d.keer ? 'Einde van de lijn: je rijdt de terugweg. ' : ''}Dienst overgenomen${mee ? ` met ${mee} reizigers aan boord` : ''}: eerst ${nu.name}, dan ${last.name}.`, 3.5);
      return;
    }
    const plan = d.halte ? { dir: d.halte.dir, first: d.halte.eerst } : planRide(d.line, c.vehicle.x, c.vehicle.y);
    d.halte = null; // alleen de eerste ronde begint op de gekozen halte; daarna plant de rit weer vanaf de plek van de bus
    d.ride = makeRide(d.line, { ...plan, max: MAX_STOPS, demand: drukteNu(c.world) });
    c.vehicle.busBediend = c.vehicle.busBediend || makeBediening(); // deuren (O) en kneel (K) bedien je zelf (#444)
    c.vehicle.rideLine = { line: d.line, dir: d.ride.dir }; // het bord en het HUD-kaartje volgen de rit (busboard3d.js, #386)
    koppelRit(c.vehicle.busBediend, d.ride); // voor het HUD: halteknop en tevredenheid (busbestuurhud.js)
    const first = startRide(d.ride);
    busCoopStart(c.world, c.vehicle, first[0].board, c.owner | 0); // samen rijden: wie er aan boord zit doet mee, later instappers niet (coopbus.js, #444)
    queueHalte(c.world, c.vehicle, { board: first[0].board, alight: 0 });
    const last = d.ride.table[d.ride.table.length - 1];
    c.timeLeft = last.arrive + 120;
    c.msg(`${d.line.name}: ${first[0].board} reizigers stappen in. Naar ${last.name}. {O}: deuren.`, 3.5);
  },

  timeout: () => 'de dienstregeling is helemaal in de soep gelopen',

  update(dt, c) {
    const d = c.data, v = c.vehicle;
    if (!d.ride) return;
    // De dienstklok telt in sidejobs.js af (c.timeLeft -= dt). Hier stond `c.timeLeft = Math.max(5, c.timeLeft)`,
    // dat zette hem elke tik terug op 5 s: de aftelling in het HUD bleef op "5s" staan en de dienst liep nooit af
    // (#502). De marge van twee minuten uit round() is genoeg, dus de klok loopt nu gewoon door.
    const bed = v.busBediend;
    if (bed && bed.slag) { bed.slag = false; stoot(d.ride.tevreden, -10); } // open deuren onderweg: de reizigers schrikken
    const bus = d.bus || (d.bus = { x: 0, y: 0, speed: 0, doors: null, tailgate: false });
    bus.x = v.x; bus.y = v.y; bus.angle = v.angle; bus.speed = v.speed || 0; bus.doors = bed || null;
    d.klefT = (d.klefT || 0) - dt;
    if (d.klefT <= 0) { d.klefT = 0.25; bus.tailgate = kleeft(bus.speed, voorligger(v, c.world.vehicles || [])); }
    const bc = bed && bed.coop;
    if (bc) busCoopTik(c.world, v, dt);
    if (bc) zieVertrek(bc, v.speed); // het eerste vertrek is als de bus echt wegrijdt, niet de 'depart' na drie seconden stilstand (F3z)
    if (bc && !bc.vertrokken) busCoopInstap(c.world, v); // wie vóór het eerste vertrek instapt doet nog mee (een verse dienst begint in een lege bus)
    for (const e of updateRide(d.ride, bus, dt)) {
      if (e.type === 'arrive') {
        pushAudioEvent(c.world, { kind: 'sting', name: 'halte' }); // aankomst op een halte (stings.js)
        const txt = e.state === 'op tijd' ? 'op tijd' : e.state === 'vroeg' ? 'te vroeg' : 'te laat';
        if (e.manual) c.msg(`${e.stop.name}: ${txt}. Open de deuren met {O}.`, 3);
        else {
          queueHalte(c.world, v, e);
          c.msg(`${e.stop.name}: ${txt}. ${e.alight} uit, ${e.board} in.`, 3);
        }
      } else if (e.type === 'depart') { if (bc && bc.laatste) { busCoopBetaal(c.world, v, bc.laatste, d.ride.tevreden.sat); bc.laatste = null; }
        if (e.oordeel) c.msg(`${e.stop.name}: ${e.oordeel.tekst}`, 2.4); // #1631 (G2)
      } else if (e.type === 'doorsopen') {
        if (bc) { nieuweHalte(bc, e.board); bc.laatste = { board: e.board, alight: e.alight }; }
        queueHalte(c.world, v, e);
        c.msg(e.last ? `${e.stop.name}: eindhalte, ${e.alight} reizigers stappen uit.` : `${e.alight} uit, ${e.board} in.${e.kneel ? ' Lage instap, fijn.' : ''}${e.voordeur ? ' Mooi voor de deur.' : ''} Sluit de deuren met {O}.`, 3);
      } else if (e.type === 'request') c.msg(`Een reiziger drukte op de halteknop: stoppen bij ${e.stop.name}.`, 2.6);
      else if (e.type === 'skipped') c.msg('Voorbij de halte met dichte deuren: de reizigers blijven staan!', 3);
      else if (e.type === 'klever') c.msg(pick(WORDS.klever), 2.6);
      else if (e.type === 'early') { c.msg(teVroegTekst(d.ride.dwellLeft, e.stop && e.stop.name), 3); if (bc) busCoopTeVroeg(c.world, v); } // samen: this halte is not paid, and everyone hears why
      else if (e.type === 'hardbrake') c.msg(pick(WORDS.hardbrake), 2.2);
      else if (e.type === 'fail') { c.fail('je bent te laat voor de dienstregeling'); return; }
      else if (e.type === 'done') {
        const sat = d.ride.tevreden.sat;
        if (bc && bc.laatste) { busCoopBetaal(c.world, v, bc.laatste, sat); bc.laatste = null; } // de eindhalte heeft geen vertrek: ook die halte betalen
        const pr = lijnPrestatie(e.score); if (pr) unlockAchievement(c.world, pr);   // van de chauffeur, in zijn eigen spel (meerijders niet)
        // loon per geplande minuut dienst plus de helft van de kaartjes (lijnloon.js, S1-norm, #1481); coopSlots: wie aan boord meedeed
        c.complete({ base: lijnBasis(e.score, d.ride.table), tip: e.score.perfect ? 15 : 0, text: `${e.score.perfect ? 'Perfecte rit!' : 'Rit gereden.'} ${tevredenWoord(sat)}.`, flawless: e.score.perfect, xp: ritPunten({ share: e.score.share, sat, haltes: d.ride.table.length }), coopSlots: bc ? bc.deelnemers.filter((s) => s !== 0) : null });
        return;
      }
    }
  },

  view(c) {
    const d = c.data, r = d.ride;
    if (!r) return {};
    const row = rideStop(r) || r.table[r.table.length - 1];
    const p = stopPos(r, row);
    return {
      marker: { x: p.x, y: p.y },
      progress: `${d.line.name} · ${r.onBoard} reizigers · ${'★'.repeat(waardering(r.tevreden.sat))}`,
      // voor de kaart (missionmaplive.js): de route en de haltes in rijrichting
      bus: { route: r.table.map((t) => stopPos(r, t)), stops: r.table.map((t, i) => ({ ...stopPos(r, t), name: t.name, next: i === r.next, done: i < r.next })) },
      goal: { label: `Naar ${row.name}`, desc: r.phase === 'dwell' ? 'Wacht op het vertrek' : 'Halteer netjes' },
    };
  },

  stop(c) {
    // Een overgenomen bus (#396) is en blijft een bus van de wereld: het bord gaat terug naar zijn eigen lijn, de
    // bus-AI rijdt weer (vehicle.js) en hij komt niet als "leftover" van de bijbaan in de opruimlijst van de volgende
    // klus (sidejobs.js cleanup). De bus blijft dus staan waar je hem achterlaat.
    const v = c.vehicle;
    if (v && c.takeover && c.takeover.vehicle === v) { v.rideLine = null; c.vehicle = null; }
  },
};


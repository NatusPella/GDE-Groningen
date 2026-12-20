// Tien nieuwe bijbanen als pure regels (#192): elk met eigen mechaniek, regio,
// verzonnen bedrijf en uitbetaling. Geen THREE, geen wereld, geen Math.random:
// de regels krijgen een rng en een abstracte invoer, zodat ze getest en herhaald
// kunnen worden. Het sidejob-contract (sidejobs.js: start, round, update, view,
// c.complete / c.fail) krijgt later per baan een dunne adapter die plaatsen,
// voertuigen en klanten neerzet en deze regels voedt; zolang die adapters er
// niet zijn staan de banen niet in SIDE_JOBS en doen ze in het spel niets.
//
// Invoer per stap (alles optioneel, ontbrekend = 0 of false):
//   speed  m/s van het voertuig    decel  remvertraging m/s^2 (positief)
//   lat    zijdelingse versnelling m/s^2    dist   m tot het huidige doel
//   bump   botsing 0..1 sinds de vorige stap    act  de speler drukt op de actieknop
//   open   (brugwachter) de brug staat open
// Uitkomst van result(s): { base, tip, flawless, text, failed } in euro's; sidejobs.js past
// SIDEJOB_PAY_MULT en het niveau er zelf op toe.
//
// Samen spelen (kwaliteitsronde 0.70, #1481): een rijdende baan kan een hulp van een meespeler kennen. kanHelpen(s, h) zegt
// waarom het nu niet kan (of null), helpen(s, h) doet het en geeft de melding. h = { speed: m/s van het voertuig,
// doelDist: m van het voertuig tot het huidige doel, naast: m van de helper tot het voertuig }. Eén ingang voor alle
// banen: hulpRonde (sidejob_bijbaan.js helperActie) en hulpMogelijk (de E-claim van de gast, view().help).
//
// Alleen Nederlands, verzonnen bedrijven, geen getoond leed: een misser is een
// klacht, een boete of een natte lading, nooit een gewonde.

import { SIDEJOB_PAY_MULT } from './economy.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const lvlK = (level) => clamp(((level || 1) - 1) / 4, 0, 1);       // 0 bij niveau 1 .. 1 bij niveau 5
const pay = (base, tip, flawless, text, failed = false) => ({ base: Math.max(0, Math.round(base)), tip: Math.max(0, Math.round(tip)), flawless: !!flawless, text, failed });

// ---------------------------------------------------------------------------------------------
// 1. Fietsbezorger: soep rondbrengen zonder te knoeien. Hard remmen en scherpe bochten morsen.
const fietsbezorger = {
  id: 'fietssoep', naam: 'Soepkoerier Zoep', bedrijf: 'Zoep Soepkeuken', regio: 'stad', voertuig: 'fiets',
  blurb: 'Soep per fiets rondbrengen zonder te knoeien',
  intro: ['Zoep Soepkeuken bezorgt warme soep per fiets.', 'Rem zacht en neem bochten rustig: elke knoeier kost je fooi.'],
  init: (level) => ({ drops: 3 + Math.round(lvlK(level) * 3), done: 0, spill: 0, maxSpill: 3 + (level >= 4 ? 0 : 1) }),
  step(s, i, dt) {
    const ev = [];
    if ((i.decel || 0) > 3.2 || (i.lat || 0) > 4.2) { s.spill = Math.min(s.maxSpill, s.spill + dt * 1.2); ev.push({ type: 'knoei' }); }
    if (s.spill >= s.maxSpill) { ev.push({ type: 'fail', why: 'de soep is leeg' }); return ev; }
    if ((i.dist ?? 99) < 3) { s.done++; ev.push({ type: 'drop', n: s.done }); if (s.done >= s.drops) ev.push({ type: 'done' }); }
    return ev;
  },
  result: (s) => s.done < s.drops ? pay(0, 0, false, 'De soep is koud geworden.', true)
    : pay(10 + s.drops * 7, Math.max(0, 14 - s.spill * 5), s.spill < 0.3, s.spill < 0.3 ? 'Geen druppel gemorst!' : 'Soep afgeleverd, met wat vlekken.'),
};

export const TAXI_INSTAP = 8, TAXI_PER_M = 0.011;
// 2. Taxichauffeur: de taximeter loopt mee met de afstand, het geduld van de klant loopt af bij te hard rijden en omwegen.
const taxichauffeur = {
  id: 'taxinacht', naam: 'Nachttaxi Noord', bedrijf: 'Taxi Noordoost', regio: 'stad', voertuig: 'auto',
  blurb: 'Klanten veilig en vlot thuisbrengen',
  intro: ['Taxi Noordoost: de meter loopt, de klant kijkt mee.', 'Te hard of een omweg? Dan zakt de fooi.'],
  // Kwaliteitsronde 0.70 (#1481): eerst haal je de klant op (hij staat aan de stoeprand en stapt in), dan rijd je de rit van tripLen
  // meter. De meter begint bij het instappen: €8 instaptarief plus €1,10 per 100 m (was €4 plus €0,22: €6 tot €8 per rit, het laagste
  // loon van alle banen). Een rit van ~1,2 km over de weg komt zo uit op ~€1.600 per uur (scripts/bijbaan_loonnorm_test.mjs).
  init: (level) => ({ fare: TAXI_INSTAP, patience: 1, picked: false, tripLen: 900 + lvlK(level) * 1200, distTravelled: 0 }),
  step(s, i, dt) {
    const ev = [];
    if (!s.picked) {
      if ((i.dist ?? 99) < 8 && (i.speed || 0) < 2) { s.picked = true; s.lastDist = undefined; ev.push({ type: 'ingestapt' }); }
      return ev;
    }
    const d = (i.speed || 0) * dt;
    s.distTravelled += d;
    s.fare += d * TAXI_PER_M;
    if ((i.speed || 0) > 21) s.patience -= dt * 0.04;                      // boven ~75 km/u
    if ((i.decel || 0) > 4) s.patience -= dt * 0.1;
    if ((i.dist ?? 0) > (s.lastDist ?? Infinity) + 0.1 && (i.speed || 0) > 3) s.patience -= dt * 0.03;   // van het doel af
    s.lastDist = i.dist ?? s.lastDist;
    s.patience = clamp(s.patience, 0, 1);
    if (s.patience <= 0) { ev.push({ type: 'fail', why: 'de klant stapt boos uit' }); return ev; }
    if ((i.dist ?? 99) < 6 && (i.speed || 0) < 2) { s.arrived = true; ev.push({ type: 'done' }); }
    return ev;
  },
  result: (s) => s.arrived ? pay(s.fare, s.patience * 15, s.patience > 0.9, s.patience > 0.9 ? 'Een prettige rit, zegt de klant.' : 'Aangekomen, de klant zucht.') : pay(0, 0, false, 'De klant is weg.', true),
};

// 3. Veerboot: een vaste overtocht met een haven-snelheidslimiet en een meerpunt waar je binnen de marge aanlegt.
const veerboot = {
  // kwaliteitsronde 0.70 (S11): de pont vaart op de Diepenring tussen Oosterhaven en Poelestraat; de oude naam (Lauwers, Wadden) klopte niet
  id: 'veerdienst', naam: 'Pont Diepenring', bedrijf: 'Pontveer Diepenring', regio: 'stad', voertuig: 'boot',
  blurb: 'Op tijd overvaren en netjes aanleggen',
  intro: ['Pontveer Diepenring: op de dienstregeling, op het Diep stapvoets.', 'Leg zacht aan bij de steiger.'],
  init: (level) => ({ limit: 2.5, speeding: 0, budget: 200 - lvlK(level) * 60, t: 0, bumps: 0, docked: false }),
  step(s, i, dt) {
    const ev = [];
    s.t += dt;
    if (i.harbour && (i.speed || 0) > s.limit) { s.speeding += dt; ev.push({ type: 'harbourSpeed' }); }
    s.bumps += i.bump || 0;
    if (s.t > s.budget) { ev.push({ type: 'fail', why: 'de dienstregeling is gemist' }); return ev; }
    if ((i.dist ?? 99) < 4 && (i.speed || 0) < 1) { s.docked = true; ev.push({ type: 'done' }); }
    return ev;
  },
  result: (s) => s.docked ? pay(60 + (1 - s.t / s.budget) * 40 - s.speeding * 2, s.bumps < 0.2 ? 20 : 0, s.speeding === 0 && s.bumps < 0.2, 'Veilig aan de steiger.') : pay(0, 0, false, 'De passagiers staan nog aan de kant.', true),
};
// Een veer pendelt: elke overtocht gaat naar de steiger aan de overkant, de verste van de twee vanaf de boot (#1460).
// Met een vast doel lag de boot na de eerste overtocht al aan de steiger en betaalde elke volgende ronde meteen.
export function veerOverkant(steigers, x, y) {
  let best = 0;
  for (let k = 1; k < steigers.length; k++) {
    if (Math.hypot(steigers[k][0] - x, steigers[k][1] - y) > Math.hypot(steigers[best][0] - x, steigers[best][1] - y)) best = k;
  }
  return best;
}

// 4. Trekkertransport: zware wagen met hooibalen. Bochten te snel nemen laat balen verschuiven en vallen.
const trekkertransport = {
  id: 'balenrit', naam: 'Balenrit', bedrijf: 'Loonbedrijf Hooiland', regio: 'oldambt', voertuig: 'trekker',
  blurb: 'Hooibalen vervoeren zonder verlies',
  intro: ['Loonbedrijf Hooiland: tien balen, één wagen, geen haast.', 'Taai door de bochten: elke bocht te snel kost een baal.'],
  init: (level) => ({ bales: 10, lost: 0, limit: 4.0 - lvlK(level) * 1.2, dropped: false, dist: 0, spanband: 0 }),
  step(s, i, dt) {
    const ev = [];
    // de spanbanden van de bijrijder (samen spelen): de balen houden een stuk meer zijkracht
    const limit = s.limit * (s.spanband > 0 ? SPANBAND_K : 1);
    s.spanband = Math.max(0, s.spanband - dt);
    if ((i.lat || 0) > limit && s.bales > 0) {
      s.shift = (s.shift || 0) + dt;
      if (s.shift > 0.8) { s.shift = 0; s.bales--; s.lost++; ev.push({ type: 'baalWeg', left: s.bales }); }
    } else s.shift = Math.max(0, (s.shift || 0) - dt);
    if (s.bales < 5) { ev.push({ type: 'fail', why: 'te veel balen verloren' }); return ev; }
    if ((i.dist ?? 99) < 5) { s.dropped = true; ev.push({ type: 'done' }); }
    return ev;
  },
  result: (s) => s.dropped ? pay(s.bales * 9, s.lost === 0 ? 25 : 0, s.lost === 0, s.lost === 0 ? 'Alle balen heel!' : `${s.bales} balen afgeleverd.`) : pay(0, 0, false, 'De wagen is half leeg.', true),
  kanHelpen: (s, h) => ((h.speed || 0) > 0.8 ? 'Zet de balen vast als de trekker stilstaat.' : s.spanband > SPANBAND_S - 10 ? 'De spanbanden zitten nog strak.' : null),
  helpen(s) { s.spanband = SPANBAND_S; s.shift = 0; return 'De spanbanden zitten strak: de balen schuiven een tijd lang minder in de bochten.'; },
};
export const SPANBAND_S = 45, SPANBAND_K = 1.4;

// 5. Kermisexploitant: een attractie in drie fases (instappen, draaien, uitstappen); op het juiste moment op de knop.
const kermisexploitant = {
  id: 'kermisdraai', naam: 'Kermisexploitant', bedrijf: 'Kermis De Vrolijke Tol', regio: 'stad', voertuig: null,
  blurb: 'Een attractie draaiende houden',
  intro: ['Kermis De Vrolijke Tol: laad in, draai, laad uit.', 'Druk op het juiste moment: te vroeg en de rij ziet het, te laat en ze worden ongeduldig.'],
  init: (level) => ({ phase: 'laden', clock: 0, window: [1.2, 2.2 - lvlK(level) * 0.8], rides: 0, target: 3 + Math.round(lvlK(level) * 3), happy: 1, perfect: 0 }),
  step(s, i, dt) {
    const ev = [];
    s.clock += dt;
    const lenOf = { laden: 4, draaien: 5, laden_uit: 3 };
    const [from, to] = s.window;
    if (i.act) {
      const inWindow = s.clock >= from && s.clock <= to + from;
      if (inWindow) { s.perfect++; s.hit = true; ev.push({ type: 'goed', phase: s.phase }); s.clock = lenOf[s.phase]; }
      else { s.happy = clamp(s.happy - 0.12, 0, 1); ev.push({ type: 'fout', phase: s.phase }); }
    }
    if (s.clock >= lenOf[s.phase]) {
      // Kwaliteitsronde 0.70: een fase zonder druk in het groen kost ook geduld; anders haalde niets doen bijna het volle loon.
      if (!s.hit) { s.happy = clamp(s.happy - 0.12, 0, 1); ev.push({ type: 'fout', phase: s.phase }); }
      s.hit = false;
      s.clock = 0;
      s.phase = s.phase === 'laden' ? 'draaien' : s.phase === 'draaien' ? 'laden_uit' : 'laden';
      if (s.phase === 'laden') { s.rides++; ev.push({ type: 'rit', n: s.rides }); if (s.rides >= s.target) ev.push({ type: 'done' }); }
    }
    s.happy = clamp(s.happy - dt * 0.004, 0, 1);
    if (s.happy <= 0.05) ev.push({ type: 'fail', why: 'de rij loopt weg' });
    return ev;
  },
  result: (s) => s.rides >= s.target ? pay(15 + s.rides * 12, s.happy * 20 + (s.hulpTip || 0), s.happy > 0.9, 'De kermis draait weer!') : pay(0, 0, false, 'De rij is naar de botsauto\'s.', true),
  // Samen spelen (G17, #1460): de tweede kassa helpt bij het instappen de rij naar binnen, één keer per rit. h.naast = m van de helper tot de post.
  kanHelpen: (s, h) => (!((h.naast ?? 99) <= PAAL_HULP_R) ? 'Kom bij de attractie staan om te helpen.' : s.phase !== 'laden' ? 'Help bij het instappen, als de volgende groep binnenkomt.' : s.kassaRit === s.rides ? 'Deze groep is al binnen.' : null),
  helpen(s) { s.kassaRit = s.rides; s.happy = clamp(s.happy + 0.1, 0, 1); hulpFooi(s); return 'De tweede kassa helpt de rij naar binnen: de rij is blijer en er komt een fooi bij.'; },
};

// 6. Bergingsdienst: eerst stil bij het wrak blijven om aan te haken, dan slepen onder een snelheidslimiet.
const bergingsdienst = {
  id: 'berging', naam: 'Bergingsdienst', bedrijf: 'Berging Hunsingo', regio: 'hogeland', voertuig: 'sleepwagen',
  blurb: 'Een gestrande auto ophalen en wegslepen',
  intro: ['Berging Hunsingo: haak aan en sleep naar de garage.', 'Aanhaken kost twee seconden stilstaan. Sleep daarna zacht.'],
  init: (level) => ({ hook: 0, hooked: false, damage: 0, limit: 14 - lvlK(level) * 3, delivered: false, samen: false }),
  step(s, i, dt) {
    const ev = [];
    if (!s.hooked) {
      if ((i.dist ?? 99) < 3.5 && (i.speed || 0) < 0.6) {
        s.hook += dt;
        if (s.hook >= 2) { s.hooked = true; ev.push({ type: 'aangehaakt' }); }
      } else s.hook = 0;
      return ev;
    }
    if ((i.speed || 0) > s.limit) s.damage += dt * 0.08;
    s.damage += (i.bump || 0) * 0.5;
    if (s.damage >= 1) { ev.push({ type: 'fail', why: 'de auto is losgeraakt' }); return ev; }
    if ((i.dist ?? 99) < 5 && (i.speed || 0) < 1.5) { s.delivered = true; ev.push({ type: 'done' }); }
    return ev;
  },
  result: (s) => s.delivered ? pay(55 + (1 - s.damage) * 25, s.damage < 0.1 ? 20 : 0, s.damage < 0.1, 'Netjes afgeleverd bij de garage.') : pay(0, 0, false, 'De auto staat nog langs de weg.', true),
  kanHelpen: (s, h) => (s.hooked ? 'Het wrak hangt er al aan.' : s.samen ? 'Je haakt al mee aan.' : !((h.doelDist ?? 99) < 6) || (h.speed || 0) > 0.6 ? 'Help bij het wrak met aanhaken, als de sleepwagen stilstaat.' : null),
  helpen(s) { s.samen = true; s.hook += 1; return 'Samen aanhaken: dat gaat twee keer zo snel.'; },
};

// 7. Strandwacht: patrouilleren; een oproep (zwemmer in problemen) moet binnen de tijd beantwoord worden door er te komen en de actieknop (fluit).
const strandwacht = {
  id: 'strandpost', naam: 'Strandwacht', bedrijf: 'Strandpost De Dollard', regio: 'eemsdelta', voertuig: 'quad',
  blurb: 'Het strand bewaken en oproepen beantwoorden',
  intro: ['Strandpost De Dollard: houd het water in de gaten.', 'Bij een oproep ben je er snel, en je fluit.'],
  init: (level, rng) => ({ calls: 2 + Math.round(lvlK(level) * 3), answered: 0, missed: 0, active: null, gap: 8 + rng() * 6, t: 0, limit: 40 - lvlK(level) * 14, rng }),
  step(s, i, dt) {
    const ev = [];
    s.t += dt;
    if (!s.active) {
      s.gap -= dt;
      if (s.gap <= 0 && s.answered + s.missed < s.calls) { s.active = { left: s.limit }; ev.push({ type: 'oproep' }); }
    } else {
      s.active.left -= dt;
      if ((i.dist ?? 99) < 4 && i.act) { s.answered++; s.active = null; s.gap = 6 + s.rng() * 6; ev.push({ type: 'geholpen', n: s.answered }); }
      else if (s.active.left <= 0) { s.missed++; s.active = null; s.gap = 6 + s.rng() * 6; ev.push({ type: 'gemist' }); }
    }
    if (s.missed >= 2) ev.push({ type: 'fail', why: 'twee oproepen gemist' });
    else if (s.answered + s.missed >= s.calls && !s.active) ev.push({ type: 'done' });
    return ev;
  },
  result: (s) => s.missed >= 2 ? pay(0, 0, false, 'Te veel oproepen gemist.', true) : pay(10 + s.answered * 14, (s.missed === 0 ? 18 : 0) + (s.hulpTip || 0), s.missed === 0, s.missed === 0 ? 'Alle oproepen beantwoord!' : 'Dienst gedraaid, een oproep gemist.'),
  // Samen spelen (G17, #1460): de tweede strandwacht is uitkijk te voet; staat hij bij de zwemmer, dan fluit hij met E en telt de oproep als
  // beantwoord. h.doelDist = m van de helper tot de zwemmer.
  kanHelpen: (s, h) => (!s.active ? 'Er is nu geen oproep.' : !((h.doelDist ?? 99) < 4) ? 'Ga naar de zwemmer om te fluiten.' : null),
  helpen(s) { s.answered++; s.active = null; s.gap = 6 + s.rng() * 6; hulpFooi(s); return 'De tweede strandwacht fluit: de zwemmer is geholpen en er komt een fooi bij.'; },
};

// 8. Studentenbus (id schoolrit blijft, saves): haltes in volgorde, nooit te hard, nooit een halte overslaan; zacht optrekken en remmen.
const schoolbus = {
  id: 'schoolrit', naam: 'Studentenbus', bedrijf: 'Studentenvervoer Westerkwartier', regio: 'westerkwartier', voertuig: 'bus',
  blurb: 'Studenten veilig naar de campus brengen',
  intro: ['Studentenvervoer Westerkwartier: halte voor halte naar de campus.', 'Rijd rustig. Alles boven de limiet kost je punten.'],
  // Kwaliteitsronde 0.70 (#1481): bij een halte stappen de studenten echt in (INSTAP_S stilstaan, ze lopen naar de deur); een
  // begeleider (samen spelen) helpt: de helft van de tijd en een fooi.
  init: (level) => ({ stops: 3 + Math.round(lvlK(level) * 2), at: 0, points: 10, limit: 13.8 - lvlK(level) * 2.5, wait: 0, begeleid: -1, hulpTip: 0 }),
  step(s, i, dt) {
    const ev = [];
    if ((i.speed || 0) > s.limit) { s.points -= dt * 0.8; ev.push({ type: 'tehard' }); }
    if ((i.decel || 0) > 3.5) { s.points -= dt * 1.5; ev.push({ type: 'hardremmen' }); }
    s.points = Math.max(0, s.points);
    if (s.points <= 0) { ev.push({ type: 'fail', why: 'de campus belt: dit gaat zo niet' }); return ev; }
    if ((i.dist ?? 99) < 4 && (i.speed || 0) < 0.4) {
      s.wait += dt;
      if (s.wait >= (s.begeleid === s.at ? INSTAP_S / 2 : INSTAP_S)) { s.wait = 0; s.at++; ev.push({ type: 'halte', n: s.at }); if (s.at >= s.stops) ev.push({ type: 'done' }); }
    } else s.wait = 0;
    return ev;
  },
  result: (s) => s.at >= s.stops ? pay(20 + s.stops * 9, s.points * 2 + (s.hulpTip || 0), s.points > 9, s.points > 9 ? 'Alle studenten op tijd, rustig gereden.' : 'Op de campus aangekomen.') : pay(0, 0, false, 'De studenten zijn te laat.', true),
  kanHelpen: (s, h) => (s.at >= s.stops ? 'Iedereen is er al.' : s.begeleid === s.at ? 'Je helpt de studenten al.' : !((h.doelDist ?? 99) < 6) || (h.speed || 0) > 0.6 ? 'Help bij de halte, als de bus stilstaat.' : null),
  helpen(s) { s.begeleid = s.at; s.hulpTip += HULP_FOOI; return 'De begeleider helpt de studenten instappen: sneller weg en een extra fooi.'; },
};
export const INSTAP_S = 3, HULP_FOOI = 4;
// G17 (#1460): de paneelbanen (kermisdraai, brugdienst) en de strandpost: een helper bij de post (binnen PAAL_HULP_R m) en een fooi per hulp,
// hooguit HULP_KEER keer per ronde (zoals bijbaanhulp.js HULP_MAX).
export const PAAL_HULP_R = 12, HULP_KEER = 3;
function hulpFooi(s) { s.hulp = (s.hulp | 0) + 1; if (s.hulp <= HULP_KEER) s.hulpTip = (s.hulpTip || 0) + HULP_FOOI; }

// 9. Melkrijder: melk warmt op tijdens de rit; de rit moet af voordat de tank te warm wordt, en elke boerderij vult de tank aan.
// Kwaliteitsronde 0.70: de opwarming was 0,04 tot 0,07 graad per seconde; vanaf niveau 2 was de rit dan niet te halen (meer dan
// de topsnelheid van de tankwagen nodig). Nu vraagt niveau 1 gemiddeld zo'n 6 m/s en niveau 5 zo'n 15 m/s (scripts/bijbaanregels_test.mjs).
const melkrijder = {
  id: 'melkrit', naam: 'Melkrijder', bedrijf: 'Zuivel Noordpolder', regio: 'veenkolonien', voertuig: 'tankwagen',
  blurb: 'Melk ophalen en op tijd bij de fabriek afleveren',
  intro: ['Zuivel Noordpolder: de melk moet koud blijven.', 'Elke boerderij is een halte; de klok loopt, en de tank warmt langzaam op.'],
  // Kwaliteitsronde 0.70 (#1481): bij een boerderij pomp je de melk over (POMP_S stilstaan bij de melkbussen); een bijrijder (samen
  // spelen) koppelt de slang: twee keer zo snel en de tank koelt een halve graad.
  init: (level) => ({ farms: 3 + Math.round(lvlK(level) * 2), at: 0, temp: 4, heat: 0.018 + lvlK(level) * 0.004, litres: 0, delivered: false, pomp: 0, hulpBij: -1 }),
  step(s, i, dt) {
    const ev = [];
    s.temp += s.heat * dt * (1 + s.at * 0.2);
    if (s.temp >= 12) { ev.push({ type: 'fail', why: 'de melk is warm geworden' }); return ev; }
    if (s.at < s.farms) {
      if ((i.dist ?? 99) < 5 && (i.speed || 0) < 0.6) {
        s.pomp += dt * (s.hulpBij === s.at ? 2 : 1);
        if (s.pomp >= POMP_S) { s.pomp = 0; s.at++; s.litres += 1500; ev.push({ type: 'boerderij', n: s.at }); }
      } else s.pomp = 0;
    } else if ((i.dist ?? 99) < 6 && (i.speed || 0) < 1) { s.delivered = true; ev.push({ type: 'done' }); }
    return ev;
  },
  result: (s) => s.delivered ? pay(s.litres / 100 * 1.1, s.temp < 7 ? 25 : s.temp < 9 ? 10 : 0, s.temp < 7, s.temp < 7 ? 'Ijskoud afgeleverd!' : 'Melk afgeleverd, nét op tijd.') : pay(0, 0, false, 'De melk is zuur.', true),
  kanHelpen: (s, h) => (s.at >= s.farms ? 'De tank is vol: naar de fabriek.' : s.hulpBij === s.at ? 'De slang zit er al aan.' : !((h.doelDist ?? 99) < 8) || (h.speed || 0) > 0.6 ? 'Help bij een boerderij, als de tankwagen stilstaat.' : null),
  helpen(s) { s.hulpBij = s.at; s.temp = Math.max(4, s.temp - 0.5); return 'De slang zit vast: het pompen gaat twee keer zo snel en de tank koelt wat af.'; },
};
export const POMP_S = 4;

// 10. Brugwachter: een rij boten en auto's wacht; open de brug als er genoeg boten zijn, sluit hem voordat het autoverkeer te lang staat.
const brugwachter = {
  id: 'brugdienst', naam: 'Brugwachter', bedrijf: 'Brugdienst Damsterdiep', regio: 'eemsdelta', voertuig: null,
  blurb: 'De brug op het juiste moment openen en sluiten',
  intro: ['Brugdienst Damsterdiep: boten willen erdoor, auto\'s willen erover.', 'Open op tijd, sluit op tijd. Niemand wacht graag.'],
  init: (level, rng) => ({ boats: 0, cars: 0, open: false, shift: 0, length: 90, passed: 0, wait: 0, complaints: 0, rng, rate: 0.35 + lvlK(level) * 0.35, openT: 0 }),
  step(s, i, dt) {
    const ev = [];
    s.shift += dt;
    if (s.rng() < s.rate * 0.12 * dt * 10) s.boats++;
    if (s.rng() < s.rate * 0.5 * dt * 10) s.cars++;
    if (i.act) { s.open = !s.open; s.openT = 0; ev.push({ type: s.open ? 'open' : 'dicht' }); }
    s.openT += dt;
    // Kwaliteitsronde 0.70: staat de autorij bij een open brug te lang (meer dan 12 auto's), dan komt er elke 8 s open-tijd een klacht,
    // en een dichte brug laat de auto's sneller weg dan ze komen. Eerst bleef de brug één keer open voor bijna vijf keer het loon.
    if (s.cars <= 12) s.klachtT = 0;
    else if (s.open) s.klachtT = (s.klachtT || 0) + dt;
    if (s.klachtT >= 8) { s.klachtT = 0; s.complaints++; ev.push({ type: 'klacht' }); }
    if (s.open) {
      if (s.openT > 3 && s.boats > 0) { s.boats--; s.passed++; s.openT = 1; ev.push({ type: 'bootDoor' }); }
      s.wait += (s.cars > 0 ? s.cars : 0) * dt * 0.02;
    } else {
      if (s.cars > 0) { s.cars = Math.max(0, s.cars - dt * s.rate * 10); }
      s.wait += s.boats * dt * 0.05;
    }
    if (s.complaints >= 4) { ev.push({ type: 'fail', why: 'te veel klachten' }); return ev; }
    if (s.shift >= s.length) ev.push({ type: 'done' });
    return ev;
  },
  result: (s) => s.complaints >= 4 ? pay(0, 0, false, 'De gemeente wil een gesprek.', true) : !s.passed ? pay(0, 0, false, 'Geen enkel schip doorgelaten. De schippers bellen de gemeente.', true) : pay(BRUG_BASIS + s.passed * BRUG_PER_SCHIP, Math.max(0, 20 - s.complaints * 8 - s.wait) + (s.hulpTip || 0), s.complaints === 0, s.complaints === 0 ? 'Geen klachten, wel veel schepen.' : `Dienst gedraaid, ${s.complaints} klachten.`),
  // Samen spelen (G17, #1460): de tweede brugwachter regelt het verkeer. Staat de brug open en de autorij lang, dan wijst hij met E de auto's
  // een omweg: vier minder in de rij en de klachtenteller begint opnieuw. Hooguit eens per BRUG_REGEL_S. h.naast = m van de helper tot de post.
  kanHelpen: (s, h) => (!((h.naast ?? 99) <= PAAL_HULP_R) ? 'Kom bij de brug staan om te helpen.' : !s.open ? 'De brug ligt dicht: het verkeer rijdt al.' : s.cars < 4 ? 'Er staat nu geen rij auto\'s.' : s.shift - (s.regelT ?? -99) < BRUG_REGEL_S ? 'Je wees het verkeer net een omweg.' : null),
  helpen(s) { s.cars = Math.max(0, s.cars - 4); s.klachtT = 0; s.regelT = s.shift; hulpFooi(s); return 'De tweede brugwachter wijst de auto\'s een omweg: de rij wordt korter en er komt een fooi bij.'; },
};
export const BRUG_REGEL_S = 10;
// #1648: een brugdienst duurt een vaste 90 s (geen reistijd), dus het loon per schip houdt een goede dienst (12 schepen) onder het uurplafond van moneynorm.js
// (scripts/bijbaan_dienstnorm_test.mjs); eerst 12 + 12 per schip: ca. 10.000 euro per uur.
export const BRUG_BASIS = 6, BRUG_PER_SCHIP = 3.5;

export const BIJBANEN = [fietsbezorger, taxichauffeur, veerboot, trekkertransport, kermisexploitant, bergingsdienst, strandwacht, schoolbus, melkrijder, brugwachter];
export const BIJBAAN_IDS = BIJBANEN.map((b) => b.id);
export const bijbaanById = (id) => BIJBANEN.find((b) => b.id === id) || null;

// QoL (#985): de loonschatting voor de telefoon en de lijst "Te doen", tot de speler eigen cijfers heeft.
// Per baan op niveau 1: de laagste en hoogste basis van een geslaagde ronde (result().base) en de hoogste
// fooi (result().tip). scripts/bijbaanregels_test.mjs rekent die waarden na met result() zelf.
export const LOON_SCHATTING = {
  fietssoep: { min: 31, max: 31, tip: 14 },
  taxinacht: { min: 18, max: 30, tip: 15 }, // een rit van 900 m (niveau 1, kortste) tot ~2 km over de weg
  veerdienst: { min: 60, max: 100, tip: 20 },
  balenrit: { min: 45, max: 90, tip: 25 },
  kermisdraai: { min: 51, max: 51, tip: 20 },
  berging: { min: 55, max: 80, tip: 20 },
  strandpost: { min: 24, max: 38, tip: 18 },
  schoolrit: { min: 47, max: 47, tip: 20 },
  melkrit: { min: 50, max: 50, tip: 25 },
  brugdienst: { min: 13, max: 48, tip: 20 }, // kwaliteitsronde 0.70: a good shift lets ~9 to 12 ships through (simulated, 90 s), not 6; loon sinds #1648 binnen het uurplafond
};
// [laag, hoog] euro per ronde, met SIDEJOB_PAY_MULT op de basis zoals sidejobs.js doet; de fooi komt erbovenop.
export function loonSchatting(id) {
  const e = LOON_SCHATTING[id];
  return e ? [Math.round(e.min * SIDEJOB_PAY_MULT), Math.round(e.max * SIDEJOB_PAY_MULT) + e.tip] : null;
}

// Een schone ronde starten: { rule, s } met de rng van de ronde.
export function startRonde(id, level = 1, rng = Math.random) {
  const rule = bijbaanById(id);
  if (!rule) return null;
  return { rule, s: rule.init(level, rng), level, events: [], over: null };
}

// Eén stap met invoer; geeft de gebeurtenissen en zet `over` ('done' | 'fail') bij het einde.
export function stapRonde(r, input, dt) {
  if (r.over) return [];
  dt = Number.isFinite(dt) ? Math.max(0, Math.min(0.25, dt)) : 0; // een hapering telt hooguit een kwart seconde
  const ev = r.rule.step(r.s, input || {}, dt);
  for (const e of ev) {
    r.events.push(e);
    if (e.type === 'fail') r.over = 'fail';
    else if (e.type === 'done' && !r.over) r.over = 'done';
  }
  return ev;
}

export const rondeResultaat = (r) => r.rule.result(r.s);

// Hoeveel doelen een ronde heeft en welke de huidige is, per baan.
export const DOELEN = {
  fietssoep: { total: (s) => s.drops, at: (s) => s.done },
  taxinacht: { total: () => 2, at: (s) => (s.picked ? 1 : 0) },
  balenrit: { total: () => 1, at: () => 0 },
  berging: { total: () => 2, at: (s) => (s.hooked ? 1 : 0) },
  schoolrit: { total: (s) => s.stops, at: (s) => s.at },
  melkrit: { total: (s) => s.farms + 1, at: (s) => Math.min(s.at, s.farms) },
};

// Samen spelen (#1481): de hulp van een meespeler in een lopende ronde, voor elke baan met kanHelpen en helpen.
// Geeft { ok, tekst }: bij ok de melding van wat er gebeurde, anders waarom het nu niet kan.
export const kentHulp = (id) => { const b = bijbaanById(id); return !!(b && b.kanHelpen && b.helpen); };
export function hulpMogelijk(r, h = {}) {
  if (!r || r.over || !r.rule.kanHelpen) return false;
  return r.rule.kanHelpen(r.s, h) == null;
}
export function hulpRonde(r, h = {}) {
  if (!r || r.over || !r.rule.kanHelpen || !r.rule.helpen) return { ok: false, tekst: '' };
  const waarom = r.rule.kanHelpen(r.s, h);
  if (waarom != null) return { ok: false, tekst: waarom };
  return { ok: true, tekst: r.rule.helpen(r.s, h) };
}

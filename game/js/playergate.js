// Het ene slot voor alles wat de speler overneemt (29-11, bug van een tester: een busdienst startte terwijl hij in een
// andere missie zat). Een missie, een bijbaan (ook de busdienst en de taxi), een dienst bij een halte of station, een
// minigame, een heli-vlucht, een uitdaging, de ballon en de duif zijn exclusief: nooit twee tegelijk. Elke starter vraagt
// gateCheck(w, soort) en toont de Nederlandse reden; dezelfde tabel stond eerder in acht kopieën (sidejobs, activitykit,
// helirun, stationtravel, postgame, dorpsuitjes, pigeonspots, safehuizen) en liep uiteen.
//
// Puur op de busy-vlaggen (busy.js), zonder DOM of three: scripts/playergate_test.mjs loopt elke combinatie na.
//
// Samen spelen: de wereld is van de host. Een gast (owner > 0) wordt tegengehouden door een lopende missie of race van de
// groep en door zijn EIGEN lopende baan of activiteit (eigenBezig, aangeleverd door de aanroeper); de baan of minigame van
// een andere speler houdt hem niet tegen (voortgang is per speler, #429).

import { playerBusy, quitRunningActivities } from './busy.js';

// Wat er loopt, in de volgorde waarin we het melden. flags: de busy-redenen die erbij horen.
export const GATE_HOLDERS = [
  { id: 'missie', flags: ['mission', 'missionPhase', 'activeRace', 'race'], tekst: 'Niet nu: maak eerst je missie af', afbreekbaar: false },
  { id: 'bijbaan', flags: ['sideJob'], tekst: 'Niet nu: je bent aan het werk', afbreekbaar: true, label: 'Je dienst stoppen' },
  { id: 'uitdaging', flags: ['challenge'], tekst: 'Niet nu: eerst die uitdaging afmaken', afbreekbaar: false },
  { id: 'activiteit', flags: ['padel', 'activityGame', 'activity'], tekst: 'Niet nu: eerst je activiteit afmaken', afbreekbaar: true, label: 'Je activiteit stoppen' },
  { id: 'heli', flags: ['heliRun'], tekst: 'Niet nu: eerst je vlucht afmaken', afbreekbaar: false },
  { id: 'ballon', flags: ['balloon'], tekst: 'Niet nu: eerst je ballonvaart afmaken', afbreekbaar: false },
  { id: 'duif', flags: ['pigeon'], tekst: 'Niet nu: je bent een duif', afbreekbaar: false },
  { id: 'trein', flags: ['train'], tekst: 'Niet nu: je zit op de trein', afbreekbaar: false },
];
const HOLDER = new Map(GATE_HOLDERS.map((h) => [h.id, h]));

// Wat start er: welke houders houden het tegen. De missie zelf start nog als een trein, ballon of duif loopt (zoals altijd:
// die missies gebruiken ze); al het andere wacht op alles.
const ALLES = GATE_HOLDERS.map((h) => h.id);
export const GATE_KINDS = {
  missie: ['bijbaan', 'uitdaging', 'activiteit', 'heli'],
  bijbaan: ALLES,   // ook de busdienst, taxi en kraan; bijbaan-op-bijbaan blokkeert zichzelf
  ov: ALLES,        // een dienst bij een halte of station, en het treinreisje
  minigame: ALLES,
  heli: ALLES,      // vlucht en duivenspot
  uitdaging: ALLES,
  vrij: ALLES,      // al het andere dat de speler overneemt (ballon, kermis, huis)
};
export const GATE_ENTRIES = Object.keys(GATE_KINDS);

// Gast (owner > 0): de groepsmissie en -race, plus wat de gast zelf draait.
const GUEST_WORLD = ['missie'];

function holderBusy(w, id) {
  return HOLDER.get(id).flags.some((f) => playerBusy(w, [f]).busy);
}

// Wat er nu de speler vasthoudt voor deze starter, of null. owner 0 = de speler van dit spel; eigenBezig: ids van de eigen
// houders van een gast (['bijbaan']), want de baan van een gast staat niet op de wereld van de host.
export function gateHolder(w, soort, { owner = 0, eigenBezig = [] } = {}) {
  const rules = GATE_KINDS[soort];
  if (!rules || !w) return null;
  const kijk = owner > 0 ? GUEST_WORLD : ALLES;
  for (const id of kijk) {
    if (!rules.includes(id)) continue;
    if (holderBusy(w, id)) return id;
  }
  if (owner > 0) for (const id of eigenBezig) if (rules.includes(id) && HOLDER.has(id)) return id;
  return null;
}

// Mag er nu iets van deze soort starten? { ok, houder, reden, aanbod }. aanbod: wat we kunnen aanbieden om de lopende af
// te breken (alleen waar dat veilig is: een dienst of activiteit; nooit een missie), of null.
export function gateCheck(w, soort, opts = {}) {
  const id = gateHolder(w, soort, opts);
  if (!id) return { ok: true, houder: null, reden: '', aanbod: null };
  const h = HOLDER.get(id);
  const aanbod = h.afbreekbaar && !(opts.owner > 0) ? { id, label: h.label, vraag: `${h.tekst}. Druk nog eens op {E} om te stoppen.` } : null;
  // Een gast die stopt of wacht heeft geen eigen missie: de opdracht is van de groep (golf 4, audit B6); "maak eerst je missie af" klopt dan niet.
  const reden = id === 'missie' && opts.owner > 0 ? 'Er loopt een opdracht van de groep. Daarna kun je starten.' : h.tekst;
  return { ok: false, houder: id, reden, aanbod };
}

// De reden als tekst, of null: de vorm van de oude blockReason-functies.
export function gateWhy(w, soort, opts = {}) {
  const b = gateCheck(w, soort, opts);
  return b.ok ? null : b.reden;
}

// De lopende baan of activiteit afbreken (na de tweede druk op E). Een module meldt hoe zijn eigen houder stopt.
const stoppers = {};
export function registerGateStop(id, fn) { if (HOLDER.has(id) && typeof fn === 'function') stoppers[id] = fn; }
export function gateAbort(w, id) {
  const h = HOLDER.get(id);
  if (!h || !h.afbreekbaar) return false;
  try {
    if (id === 'activiteit') quitRunningActivities(w);
    else if (stoppers[id]) stoppers[id](w);
    else return false;
  } catch (e) { console.error('slot afbreken', e); return false; }
  return !holderBusy(w, id);
}

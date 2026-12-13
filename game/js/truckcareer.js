// Truck driver (#1570, epic Vrachtwagenchauffeur): the career of the vak Vrachtwagen at Hunze Vrachtvervoer, as a mini-sim of long-haul trucking.
// Three tracks of one career:
//   - short runs (rank 1 and 2, Bijrijder and Opleggerkoppelaar): the town around the depot, coupling and reversing against a loading door;
//   - regional (rank 3 and 4, Vrachtrijder and Containerchauffeur): runs of tens of kilometres, cold chain, fragile goods, dangerous goods from rank 4;
//   - national (rank 5 and 6, Chef wagenpark and Baas van de snelweg): the long hauls across Groningen, Drenthe and Friesland, oversize loads, your
//     own fleet with hired drivers, convoys.
// In the story the career fits after the Loket (the first real jobs of Tammo and Tessa): a free choice of an invented company, here Hunze Vrachtvervoer.
// This file is what stays behind for the endless mode: the core loop and what every rank means (the Dienstkaart in the Loopbanen screen,
// loopbaanui.js), a rank moment from rank 2 to 6 via the rank hook (docs/RANKMOMENTS.md), and the first-day talk for a driver who skipped the intro.
// Pure: no DOM, no world, no THREE, no storage. Money and points are those of the career itself (loopbaan.js, per player); the orders are in
// vrachtbeurs.js, the rest times in vrachtrijden.js, the fleet in vrachtbedrijf.js, the convoy in vrachtkonvooi.js.
//
// Samen spelen: rank, points, orders and tachograph are per player and never shared or doubled; the rank moment plays locally on the player's own
// device. Two players can drive a convoy or take over each other's trailer (vrachtkonvooi.js); the one who delivers gets the pay.
import { registerRankMoment } from './rankmoments.js';
import * as L from './loopbaan.js';
import { classesAt, CLASS_NAMES, CARGOS, KIND_NAMES } from './vrachtbeurs.js';

export const TRUCK_VAK = 'vracht';
// De haak voor de baan (sidejob_vracht.js): de rang van deze speler in het vak. loopbaanlive.js zet hem; zonder haak is het rang 1.
export const rangHook = { haal: () => 1 };
export const COMPANY = 'Hunze Vrachtvervoer';
export const SHORT_TOT = 2;       // rank 1 and 2: short runs
export const REGIONAL_TOT = 4;    // rank 3 and 4: regional; above that national

export const trackOf = (rank) => { const n = Math.floor(rank) || 1; return n <= SHORT_TOT ? 'short' : n <= REGIONAL_TOT ? 'regional' : 'national'; };
export const TRACK_NAMES = Object.freeze({ short: 'Ritjes', regional: 'Regionaal', national: 'Landelijk' });

// What opens at which rank beyond the cargos (those come from vrachtbeurs.js): the own truck, the garage, hired drivers, the convoy lead.
export const FEATURE_RANK = Object.freeze({ buyTruck: 3, tune: 3, hireDriver: 5, convoy: 2, hazmat: 4, oversize: 5, national: 5 });
export const unlocked = (feature, rank) => (FEATURE_RANK[feature] || 99) <= Math.max(1, Math.floor(rank) || 1);

export const CORE_LOOP = {
  short: [
    `Pak bij ${COMPANY} de trekker en kies een rit op de vrachtbeurs.`,
    'Rij achteruit onder de oplegger tot hij vastklikt, laad en breng de lading naar de klant.',
    'Zet de oplegger achteruit tegen de laaddeur. Zonder inklapper en zonder klap is het loon heel.',
    'Elke rit geeft loon en punten. Met genoeg punten stijg je in rang en mag je verder van huis.',
  ],
  regional: [
    'Kies op de vrachtbeurs een rit van tientallen kilometers: let op het gewicht, de uiterste tijd en de lading.',
    'Je rijdt met een tachograaf: na een stuk rijden is een pauze verplicht op een parkeerplaats of bij een truckstop.',
    'Tank op tijd, want een lege tank is een lange wandeling. Een tolvrije route scheelt geld maar duurt langer.',
    'Gevaarlijke stoffen en breekbare lading betalen meer, en een boete of schade gaat van je loon af.',
  ],
  national: [
    'De lange ritten door Groningen, Drenthe en Friesland: de navigatie wijst de weg, het bord boven de weg bevestigt het.',
    'Koop je eigen truck, tune hem in de garage en huur chauffeurs in die ritten voor je rijden.',
    'Overmaatse lading rijdt langzamer en vraagt een rustige hand; een konvooi met een tweede speler betaalt extra.',
    'Als baas van de snelweg kent het hele Noorden je nummerbord.',
  ],
};

export const ROLES = [
  { rank: 1, track: 'short', role: 'Bijrijder', what: `Je helpt bij ${COMPANY}: de eerste oplegger koppelen en een korte rit in de stad.` },
  { rank: 2, track: 'short', role: 'Opleggerkoppelaar', what: 'Je koppelt en laadt zelf, ook koellading en breekbare spullen, en kunt in een konvooi meerijden.' },
  { rank: 3, track: 'regional', role: 'Vrachtrijder', what: 'Regionale ritten, je eigen truck kopen en de garage. Let op je rijtijden.' },
  { rank: 4, track: 'regional', role: 'Containerchauffeur', what: 'Met het gevaarlijke-stoffenbewijs mag je brandbare en bijtende lading rijden, tegen een hoger tarief.' },
  { rank: 5, track: 'national', role: 'Chef wagenpark', what: 'Landelijke ritten, overmaatse lading en chauffeurs inhuren: jouw wagenpark rijdt ook als jij slaapt.' },
  { rank: 6, track: 'national', role: 'Baas van de snelweg', what: 'Alles staat open: de zwaarste lading, de langste ritten en een eigen konvooi.' },
];

// What a rank adds on the board, in words: the classes and the cargo kinds that open at that rank.
export function opens(rank) {
  const r = Math.max(1, Math.min(6, Math.floor(rank) || 1));
  const classes = classesAt(r).map((c) => CLASS_NAMES[c]);
  const kinds = [...new Set(CARGOS.filter((c) => c.rank <= r).map((c) => KIND_NAMES[c.kind]))];
  return { classes, kinds };
}

// The Dienstkaart for the Loopbanen screen: the core loop of this track, the role now and the role of the next rank. null for another vak.
export function truckGuide(vak, niveau) {
  if (vak !== TRUCK_VAK) return null;
  const info = L.vakInfo(vak);
  if (!info) return null;
  const n = Math.max(1, Math.min(L.MAX_NIVEAU, Math.floor(niveau) || 1));
  const now = ROLES[n - 1], next = n < L.MAX_NIVEAU ? ROLES[n] : null;
  return {
    titel: `Zo werkt het bij ${COMPANY}: ${TRACK_NAMES[now.track].toLowerCase()}`,
    spoor: now.track,
    stappen: CORE_LOOP[now.track].slice(),
    nu: { titel: info.titels[n - 1], rol: now.role, wat: now.what },
    volgende: next ? { titel: info.titels[n], rol: next.role, wat: next.what } : null,
  };
}

// --- first day: for a driver who did not play the story that leads here ----------------------------------------------------------------------------

const INTRO = [
  ['Planner Reinder', `Hunze Vrachtvervoer, planner Reinder. Jij bent de nieuwe? De trekker staat klaar en de oplegger staat bij de laaddeur.`],
  ['Planner Reinder', 'Eerst koppelen: achteruit eronder tot hij klikt. Dan laden, rijden en lossen. Geen inklappers, dan zijn we vrienden.'],
];
const talk = (regels) => regels.map(([speaker, text]) => ({ speaker, text, voice: null, channel: 'stem', textOnly: true }));
// Na het Loket (het eerste echte baantje van Tammo en Tessa, vak Kantoor): een vrije keuze voor een verzonnen bedrijf; zij kiezen Hunze Vrachtvervoer. Wie het Loket
// niet deed hoort alleen Reinder. Vier korte regels, nooit een eis.
export const NA_LOKET = [
  ['Anita', 'Een jaar stempels was genoeg. Dit is een jaar weg.'],
  ['Tammo', 'Ik had liever een bank met stuur. Dit komt dichtbij.'],
  ['Planner Reinder', 'Hunze Vrachtvervoer, Reinder. De dame van het Loket belde: twee mensen, een oplegger, een planning. Jullie dus.'],
];
export function introTalk(vak, { seen = false, naLoket = false } = {}) {
  if (seen || vak !== TRUCK_VAK) return [];
  return talk(naLoket ? [...NA_LOKET, ...INTRO] : INTRO);
}

// --- rank moments (rank 2 to 6) ---------------------------------------------------------------------------------------------------------------------
// 'Anita' is the speech key of Tessa (on screen Tessa). Every line at most 25 words, three to five lines.
export const MOMENTS = {
  2: [
    ['Planner Reinder', 'Opleggerkoppelaar. Je hebt hem zonder klap onder die oplegger gekregen. Dat is meer dan de vorige invaller kon zeggen.'],
    ['Tammo', 'Hij had een kleinere oplegger.'],
    ['Planner Reinder', 'Hij had een kleiner geduld. Vanaf nu mag je koeling en glas, en je mag achter een collega aan rijden.'],
  ],
  3: [
    ['Planner Reinder', 'Vrachtrijder. Vanaf nu rijd je naar Assen, Hoogezand, Leek. Je krijgt een tachograaf mee: na een uur rijden is pauze verplicht.'],
    ['Anita', 'Een uur is lang.'],
    ['Planner Reinder', 'In het spel twintig minuten. De echte controleur heeft geen humor, de onze ook niet.'],
    ['Tammo', 'Mag ik mijn eigen truck?'],
    ['Planner Reinder', 'Bij de garage. Maar de diesel is van jou.'],
  ],
  4: [
    ['Tonnie', 'Tonnie, truckstop De Zwaaikom. Planner Reinder zei dat je het gevaarlijke-stoffenbewijs hebt. Dan krijg je hier het goede kopje koffie.'],
    ['Tammo', 'Wat is het slechte kopje?'],
    ['Tonnie', 'Dat is voor wie rijdt met brandbare vaten en dan ook nog gaat schuiven. Rustig in de bocht, mensen.'],
    ['Anita', 'Rustig in de bocht.'],
  ],
  5: [
    ['Planner Reinder', 'Chef wagenpark. Je mag chauffeurs inhuren, en elke rit door heel het Noorden. Ik heb een windmolenmast die niemand wil.'],
    ['Tammo', 'Waarom wil niemand die?'],
    ['Planner Reinder', 'Hij is drie keer zo lang als de truck. Je rijdt langzaam, je rijdt rustig, en je ontwijkt de rotondes.'],
    ['Anita', 'Alle rotondes.'],
    ['Planner Reinder', 'Alle rotondes. De rest van de provincie.'],
  ],
  6: [
    ['Tonnie', 'Baas van de snelweg. De koffie is voortaan gratis, maar je moet wel blijven staan als hij klaar is.'],
    ['Planner Reinder', 'Een eigen konvooi, de zwaarste vracht en de langste ritten. Ik ga een bordje voor je ophangen.'],
    ['Tammo', 'Wat staat erop?'],
    ['Planner Reinder', 'Niet harder dan negentig. Dat bordje hangt overal, maar bij jou is het een compliment.'],
  ],
};

export const momentId = (rang) => `vracht-rang${rang}`;
for (const [rang, regels] of Object.entries(MOMENTS)) registerRankMoment({ id: momentId(+rang), vak: TRUCK_VAK, rang: +rang, scene: { soort: 'talk', regels } });

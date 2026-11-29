// Het korte doel van een verhaalstap (audit speelbaarheid 23-11, docs/AUDIT-SPEELBAARHEID-23-11.md).
// Puur: geen DOM, geen wereld. De doelbalk, het kaartlabel, de wegwijzer in de wereld en de herinnering lazen tot nu toe
// de TITEL van de stap ("Ga naar: Het museum stond er al zo"). Een titel is een grap of een naam, geen opdracht. Hier staat
// per stap één werkwoordelijke zin van hoogstens MAX_DOEL tekens met de plek erin; de lange uitleg blijft in het appje
// (`lead`) en in Te doen. Een stap zonder regel valt terug op de titel, zodat een nieuwe stap nooit leeg staat
// (scripts/stepdoel_test.mjs keurt dat af voor elke stap die een plek heeft).
//
// Samen spelen: de verhaalstap is van wie het spel opende; een gast ziet het doel niet in zijn eigen balk (de gastkaart
// krijgt de doelen via het EXTRA-bericht). Niets hiervan wordt opgeslagen.

import { U40_DOEL } from './u40_kennismaking_data.js';

export const MAX_DOEL = 44;

export const STEP_DOEL = Object.freeze({
  ...U40_DOEL, // 40-uurbrief 29-11
  'h1-vismarkt': 'Loop naar de Vismarkt',
  M01: 'Praat met Berend bij het Martinikerkhof',
  'h2-scooters': 'Ga naar de scooters voor het portiek',
  'h2-bon': 'Ga naar het politiebureau voor de bon',
  'h3-omroeper': 'Luister naar de omroeper op de Grote Markt',
  'h3-bert': 'Ga naar Bert op het dak bij het station',
  'h3-koos': 'Ga naar de visboer op de Vismarkt',
  'h3-fiets': 'Ga naar de fietsenmaker aan de Rademarkt',
  'h3-borrel': 'Ga naar de borrelcommissie in Ebbinge',
  'h3-concierge': 'Ga naar het prikbord van de Oosterpoort',
  'h3-plantsoen': 'Ga naar het Noorderplantsoen',
  'h3-kiezelweek': 'Ga naar het Academiegebouw, waar het begon',
  'h4-beheer': 'Luister naar de omroeper in Warffum',
  'h4-aaltje': 'Ga naar het erf: Tante Aaltje wacht',
  'h5-mand': 'Ga naar huis voor de mand soep',
  'h6-bord': 'Ga naar het sportpark van De Hoekers',
  // Hogeland en Veenkoloniën (29-11, #1382)
  'h5-ypie': 'Ga naar het erf naast hoeve Zeldenrust',
  'h5-weer': 'Ga naar het erf van Foppe bij Usquert',
  'h5-loonwerker': 'Ga naar het loonbedrijf bij Uithuizen',
  'h5-oogstfeest': 'Ga naar het erf van Zeldenrust',
  'h6-scheids': 'Ga naar het sportpark van De Hoekers',
  'h6-cafe': 'Ga naar café De Wierde in Baflo',
  'h7-toren': 'Ga naar de scheve toren van Bedum',
  'h14-kanaal': 'Ga naar de kade in Stadskanaal',
  'h14-terapel': 'Ga naar het dorpsveld van Ter Apel',
  M02: 'Ga naar de pinautomaat in de Herestraat',
  N1: 'Ga naar Sjabbe in de Herestraat',
  N2: 'Ga naar de duif op de gang thuis',
  N3: "Ga naar Beppe's huis voor soep",
  N4: 'Ga naar Station Groningen',
  W1: 'Ga naar huis en proef wat Tessa maakte',
  M03: 'Ga naar Het Loket bij de Grote Markt',
  M04: 'Praat met Bert op het Stationsplein',
  M05: 'Praat met Sjoerd bij het Academiegebouw',
  M06: 'Pak de bal in het museum',
  M07: 'Ga naar de groothandel in de Bornholmstraat',
  M08: 'Loop te voet naar de Noorderhaven',
  N10: 'Ga naar het terras aan de Grote Markt',
  N8: 'Ga naar Oma aan de Noorderhaven',
  T1: 'Neem de trein naar Warffum',
  M09: 'Praat met Geesje in Warffum',
  N5: 'Ga naar het erf bij Warffum',
  K1: 'Ga naar de pastorie in Warffum',
  M10: 'Ga naar het erf van de kerk: Jelle komt',
  A1: 'Ga naar de bietenoogst bij Hoogkerk',
  N11: 'Ga naar Bedum voor een bezorgrondje',
  N12: 'Ga naar de flat in Paddepoel',
  'h7-wijziging': 'Ga naar de halte in Winsum, bij het bord',
  'h8-rubberboot': 'Ga naar Klaas in Zoutkamp voor de rubberboot',
  'h9-pont': 'Ga naar de pont in Lauwersoog, naar Hettie',
  'h9-kip': 'Ga naar de vishaven van Lauwersoog',
  'h9-afslag': 'Ga naar de visafslag van Zoutkamp voor Bram',
  'h9-zandbank': 'Ga naar de zandbank bij het Lauwersmeer',
  'h9-reddingspost': 'Ga naar Menno bij het Lauwersmeer',
  'h9-wadgids': 'Ga naar de kerk van Pieterburen voor Sipke',
  'h9-zeehonden': 'Ga naar de zeehonden bij Pieterburen',
  'h9-dijkgraaf': 'Ga naar de zeedijk bij Uithuizen voor Egbert',
  'h9-veer': 'Ga naar Hettie in de Eemshaven',
  'h9-vogelhut': 'Ga naar de vogelkijkhut bij Zoutkamp',
  'h10-lamp': 'Ga naar huis om de lamp op te hangen',
  'h10-euroborg': 'Ga naar de Euroborg voor de wedstrijd',
  'h10-bestelling': 'Ga naar Sander voor het portiek',
  'h11-mem': "Ga naar huis voor het appje uit Friesland",
  'h11-inschrijving': "Ga naar het Loket bij de Grote Markt",
  'h12-hoving': "Ga naar de bewaarder in het museum",
  'h12-henk': "Ga naar Garage Knalpot in Haren",
  'h13-bankje': "Ga naar Beppe's huis voor een kop thee",
  'h14-perron': "Ga naar Station Veendam",
  'h15-horloge': "Ga naar de Herestraat voor het horloge",
  'h15-jas': "Ga naar Beppe's huis voor de jas",
  'h15-brief': "Ga naar huis: er ligt post op de mat",
  'h16-oudwoude': "Ga naar Oudwoude voor het afscheid",
  N6: 'Ga naar Klaas in Noordpolderzijl',
  N7: 'Neem de streekbus naar Winsum',
  D1: 'Ga naar het busstation voor de laatste bus',
  D2: 'Ga naar de bushalte in Winsum',
  D3: 'Ga naar perron 1 van Station Groningen',
  L1: 'Ga naar de weide bij vliegveld Eelde',
  L2: 'Ga naar de Dollarddijk bij Termunten',
  Z1: 'Ga naar de steiger bij de Diepenring',
  Z2: 'Ga naar de kade bij het Rustpunt',
  Z3: 'Ga naar de sluis bij Zoutkamp',
  T2: 'Neem de streekbus naar Zoutkamp',
  M11: 'Praat met Klaas in Zoutkamp',
  K2: 'Ga naar de kade in Zoutkamp',
  M12: 'Praat met Dijkstra in Lauwersoog',
  J1: 'Ga naar huis voor de post op de mat',
  M13: 'Praat met Lammert in de Eemshaven',
  K3: "Ga naar Lammerts havenkantoor",
  M14: 'Ga naar de dijk bij Bierum',
  J2: 'Ga naar de brug in Appingedam',
  W2: 'Ga naar het havenhuis in Delfzijl',
  T3: 'Neem de trein naar Winschoten',
  M15: 'Praat met Roelfien bij Midwolda',
  M16: 'Zoek Durk en Douwe op de kermis',
  A2: "Ga naar de botsauto's op de Grote Markt",
  J3: 'Ga naar het erf bij Siddeburen',
  M17: 'Praat met Wubbo in Veendam',
  J4: 'Ga naar het terras aan het Oosterdiep',
  M18: 'Ga naar Wiebelwerk in de Stad',
  N9: 'Ga naar de dijk bij de Dollard',
  J5: 'Ga naar de Escapade in Stadskanaal',
  M19: 'Ga naar de stoomtrein in Veendam',
  J6: 'Ga naar huis: Beppe komt langs',
  V1: 'Koop schoenen en een shirt',
  V2: 'Ga naar de training in Veendam',
  V3: 'Haal drinken bij de avondwinkel',
  T4: 'Ga naar Vesting Bourtange',
  M20: 'Ga naar het Beleg van Bourtange',
  M21: 'Haal de Escapade terug van de trein',
  F1: 'Ga naar de aanhanger bij Zuidhorn',
  M22: "Ga naar Tinus' schuur bij Zuidhorn",
  F2: 'Ga naar de loods in Hoogkerk',
  M23: "Ga naar Tinus' schuur bij Zuidhorn",
  M24: 'Praat met Bert op de Grote Markt',
  M25: "Ga naar Oma's keuken aan de Noorderhaven",
  M26: 'Ga naar de Grote Markt: het Ontzet',
  F3: "Ga naar Oma's keuken aan de Noorderhaven",
  F4: 'Ga naar de Vismarkt',
  F5: 'Ga naar de kade aan de Noorderhaven',
  M27: 'Praat met Willemien in Loppersum',
  M28: 'Rij de verhuisbus naar de wisselwoning',
  M29: 'Ga naar Willemien: het huis is klaar',
  T5: 'Ga naar Vesting Bourtange',
  M30: 'Ga naar het proefbeleg in Bourtange',
  F6: 'Ga naar de Vismarkt',
});

// Het doel dat de speler leest: de korte zin, anders de titel (een stap zonder regel, of een onbekende stap).
export function stepDoel(step) {
  if (!step) return '';
  const d = Object.hasOwn(STEP_DOEL, step.id) ? STEP_DOEL[step.id] : '';
  return d || String(step.title || '');
}

// Voor een zin als "Nog even dit: ...": het doel met een kleine beginletter, zodat het in een zin past.
export const doelInZin = (doel) => {
  const t = String(doel || '').trim();
  return t ? t.charAt(0).toLowerCase() + t.slice(1) : '';
};

// De ene regel voor "wanneer is iets speelbaar" (#1537, epic #1542): alles hangt aan de verhaalvoortgang (unlockgate.js), behalve wat hier
// met een reden in de lijst van vrije dingen staat. Dit bestand is data: geen DOM, geen wereld, geen opslag.
//
//  - Verhaalstappen komen één voor één (storyarc.js nextStoryStep): bij een nieuw spel is alleen de eerste stap speelbaar.
//  - Een vak (loopbaan) en zijn bijbanen openen op de stap waar het verhaal het inleidt of er werk in vraagt (unlockgate.js firstStepOfTrade).
//  - Een activiteit die bij zo'n vak of wereld hoort (hengelen, vliegschool, kermis, voetbal ...) volgt dezelfde poort: ACTIVITY_WORLD.
//  - Wat bewust vrij is (minigames en plekken buiten het verhaal, besluit 11-12 'vrij wisselen buiten missies') staat in FREE_FROM_START,
//    in één lijst, met reden. Een nieuwe activiteit staat in de ene of de andere lijst; scripts/unlock_audit_test.mjs bewaakt dat.
// Samen spelen: de poort leest de eigen verhaalstand van elke speler (#429); wat een gast ontgrendelt is van hem, de host beslist niets.

// Activiteit (activities.js) -> de wereld van de poort die hem opent.
export const ACTIVITY_WORLD = {
  hengelen: 'hengelen',
  vliegschool: 'lucht',
  vluchtdienst: 'lucht',
  vaardienst: 'water',
  regatta: 'water',
  kermis: 'kermis',
  hoogvlieger: 'kermis',
  penalty: 'voetbal',
  voetbal: 'voetbal',
  boeren: 'farm',
};

const VRIJ = 'vrije minigame of plek buiten het verhaal (besluit 11-12: vrij wisselen buiten missies)';

// Bewust vrij vanaf het begin van een nieuw spel: activiteiten zonder vak of verhaalwereld, in één groep met de reden.
export const FREE_FROM_START = [
  { id: 'carbid', reden: VRIJ },
  { id: 'geheimen', reden: 'verborgen plekjes in de stad zoeken: een verkenning, geen verhaal' },
  { id: 'drift', reden: VRIJ },
  { id: 'discgolf', reden: VRIJ },
  { id: 'pitchputt', reden: VRIJ },
  { id: 'skatepark', reden: VRIJ },
  { id: 'kartbaan', reden: VRIJ },
  { id: 'zwembad', reden: VRIJ },
  { id: 'klimtoren', reden: VRIJ },
  { id: 'waterski', reden: VRIJ },
  { id: 'carillon', reden: VRIJ },
  { id: 'pannenkoek', reden: VRIJ },
  { id: 'wandeling', reden: VRIJ },
  { id: 'evenementen', reden: 'dagelijkse evenementen in de stad: wereldleven, geen verhaal' },
  { id: 'ringrace', reden: 'de ringweg is open voor wie wil racen; de race van het verhaal is een eigen stap' },
  { id: 'safehuis', reden: 'veilige plekken om te slapen en op te slaan: nodig vanaf de eerste dag' },
  { id: 'pvparena', reden: 'alleen bij Samen spelen en alleen als beide spelers meedoen (passieve stand uit)' },
];
export const FREE_IDS = FREE_FROM_START.map((f) => f.id);

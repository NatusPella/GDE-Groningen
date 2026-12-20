// Side-story arc of the Hogeland and the Veenkoloniën (#1382): "De Rollende Toonbank", six small stories of two to four minutes along the weekly
// round of Reinder Smeenge, an invented grocer who drives a shop on wheels from Usquert and Eenrum down to the long canals of the Veenkoloniën.
// Annechien Lanting, an invented potato grower in Wildervank who names every new variety, comes in halfway and stays to the end. The voiced
// introductions are the optional story steps h7g-winkel and h7g-pieper (docs/verhaal/nieuw/09-script-zijbogen.md); every mission text here
// introduces its people again, so the arc also reads without them.
// Each story has the five parts of docs/ZIJVERHAAL-SJABLOON.md: intro, play, a reversal, a heart and a keepsake, plus a message afterwards.
// The texts stay without a voice (decision 16, docs/CANON-BESLUITEN-13-12.md). Only append: the index of a side mission is in the save.
//
// Multiplayer (Samen spelen): every story is a mission of the world (whoever opened the game). A guest sees the target on the map and joins by
// being there (goto and hold count as working, the choice is a group vote, a guest's timing key goes to the host, coopstatus.js); the reward
// and the keepsake go per player through succeed() to everyone who joined (Meedoen J), in their own save. The arc order is a gate on the
// story flags of the player whose game runs the mission. Dropping out or joining later changes nothing that a player already got.
import { spotAt, timingRounds, choiceStage, sideMission } from './sidearckit.js';

// Real places (latitude, longitude), checked on 19-12 against the OSM tiles of the province (scripts/qa/plek_zoek.mjs): on or beside a road,
// outside buildings and water.
export const PLAINS_SPOTS = {
  usquert: [53.40392, 6.61094],      // the main street of Usquert
  eenrum: [53.36265, 6.46122],       // the square by the church of Eenrum
  wildervank: [53.07840, 6.86289],   // the road along the canal in Wildervank (water 13 m)
  musselkanaal: [52.93175, 7.01184], // the road at a lift bridge in Musselkanaal (water 9 m)
  stadskanaal: [52.99062, 6.95679],  // the centre of Stadskanaal
  uithuizen: [53.40645, 6.67686],    // the lane by the borg of Uithuizen
};
const at = (key, d) => spotAt(PLAINS_SPOTS, key, d);

const MISSIONS = [
  sideMission({
    mid: 'hogbeschuit', label: 'Beschuit voor Usquert', spot: at('usquert'),
    intro: ['Reinder Smeenge rijdt met zijn rijdende winkel De Rollende Toonbank elke week dezelfde ronde over het Hogeland. In Usquert koopt een vrouw al elf jaar elke dinsdag één pak beschuit. Vandaag staat de wagen stil met een lekke band.', 'Doel: haal het pak beschuit bij de wagen, kies hoe je het brengt en wacht bij de voordeur tot er opengedaan wordt.'],
    outro: 'Het pak beschuit staat op de keukentafel, naast tien andere ongeopende pakken. De vrouw schenkt koffie in en vraagt hoe het met de band gaat.',
    timeUp: 'de band is geplakt en Reinder brengt het zelf', costRow: ['Bezorgd', 'Eén pak beschuit, het elfde'], reward: 120,
    say: 'Usquert, een rijdende winkel met een lekke band en een pak beschuit dat moet aankomen.',
    stages: [
      { kind: 'goto', target: at('usquert'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de wagen van Reinder in Usquert', say: 'Een grote bestelbus met een luik, een bord DE ROLLENDE TOONBANK en een band die plat is.' },
      { ...choiceStage('Reinder Smeenge', 'Hoe breng je een pak beschuit heel naar de voordeur?', [['In je armen, als een pasgeboren lammetje', 'Het pak blijft heel. Een buurman zwaait.'], ['Achterop de fiets van Reinder', 'Het mandje draagt al elf jaar beschuit. Het kent de weg.'], ['In de bakfiets van de buren', 'De buren lenen hem uit, op voorwaarde dat je zwaait.']]), kicker: 'Het vervoer', label: 'Kies hoe je de beschuit brengt', say: 'Beschuit breekt als je ernaar kijkt. Rustig aan.' },
      { kind: 'hold', target: at('usquert', [0.0003, 0.0004]), radius: 12, time: 5, mode: 'foot', ticks: ['De deur gaat open voordat je aanbelt.', 'Ze kijkt naar het pak en zegt: kom binnen, de koffie is al gezet.'], label: 'Wacht bij de voordeur', say: 'Bel niet aan. Ze heeft je al gezien.' },
    ],
  }),
  sideMission({
    mid: 'hogtoeter', label: 'De toeter van Eenrum', spot: at('eenrum'),
    intro: ['De rijdende winkel van Reinder Smeenge speelt bij elke halte een deuntje op de toeter. In Eenrum staat een groepje dorpsbewoners al bij de kerk te wachten, en ze zeggen dat het deuntje niet klopt.', 'Doel: ga naar het pleintje bij de kerk, kies het deuntje en speel het op de maat, precies op het hele uur.'],
    outro: 'Om drie uur klinkt het deuntje over Eenrum, precies op tijd. Iemand zet een horloge gelijk. Reinder doet alsof hij dat niet ziet.',
    timeUp: 'het hele uur is voorbij en het dorp heeft zelf geraden hoe laat het is', costRow: ['Gespeeld', 'Eén deuntje, precies op het hele uur'], reward: 120,
    tagRows: { 'toeter-uur': ['Het deuntje', 'Op de seconde, iedereen zette het horloge gelijk'], 'toeter-bijna': ['Het deuntje', 'Een tel te laat, en het dorp vond het prima'] },
    say: 'Eenrum, de kerk, een rijdende winkel en een deuntje dat op tijd moet komen.',
    stages: [
      { kind: 'goto', target: at('eenrum'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar het pleintje bij de kerk van Eenrum', say: 'De wagen van Reinder staat bij de kerk. Een paar mensen kijken op hun horloge.' },
      { ...choiceStage('Een dorpsbewoner', 'Welk deuntje hoort bij Eenrum?', [['Het oude deuntje, vier noten', 'Ze knikken. Vier noten, zoals vroeger.'], ['Een nieuw deuntje, vijf noten', 'Vijf noten is één te veel, zegt iemand, maar het mag.'], ['Het deuntje van de kerkklok', 'Iedereen kijkt naar de toren. Daar is het stil.']]), kicker: 'Het deuntje', label: 'Kies het deuntje', say: 'Elk deuntje is goed, als het maar op tijd komt.' },
      { kind: 'timing', kicker: 'De toeter', help: 'druk op het hele uur', goodAt: 2, tagGood: 'toeter-uur', tagLow: 'toeter-bijna', label: 'Speel het deuntje precies op het hele uur', say: 'Kijk naar de grote wijzer. Niet naar de mensen.', rounds: timingRounds([['Nog tien tellen.', 'Je wacht.', 'Je drukt bijna.'], ['Nog drie tellen.', 'Je hand ligt op de toeter.', 'Je hand ligt op de verkeerde knop.'], ['De wijzer staat op twaalf.', 'Het deuntje klinkt over het plein.', 'Het deuntje klinkt, één tel later.']]) },
    ],
  }),
  sideMission({
    mid: 'hograsnaam', label: 'Een naam voor rij negentien', spot: at('wildervank'),
    intro: ['In Wildervank kweekt Annechien Lanting nieuwe aardappels, en elke nieuwe krijgt een naam. Daarover beslist de rassencommissie: vier mannen op een bankje langs de vaart, die het al twee weken niet eens worden over rij negentien.', 'Doel: ga naar het bankje, kies een naam om voor te stellen en vang op het goede moment alle vier de knikken.'],
    outro: 'De commissie knikt, één voor één, en daarna nog een keer allemaal tegelijk. Annechien schrijft de naam op een paaltje. Niemand gaat naar huis.',
    timeUp: 'de commissie heeft de vergadering verdaagd tot morgen, op hetzelfde bankje', costRow: ['Benoemd', 'Rij negentien heeft een naam'], reward: 130,
    tagRows: { 'ras-knik': ['De commissie', 'Vier knikken, in één keer'], 'ras-traag': ['De commissie', 'Vier knikken, waarvan één pas na een koekje'] },
    say: 'Wildervank, een vaart, een bankje en vier mannen die een aardappel een naam geven.',
    stages: [
      { kind: 'goto', target: at('wildervank'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar het bankje van de rassencommissie in Wildervank', say: 'Vier mannen op één bankje langs de vaart. Ze schuiven niet op.' },
      { ...choiceStage('Annechien Lanting', 'Welke naam stel je voor voor rij negentien?', [['De Vaartkant', 'Eén man knikt. De andere drie kijken naar de vaart.'], ['Kort Geduld', 'Ze lachen. Dat is een naam voor een aardappel die snel gaar is.'], ['De Commissie', 'Ze worden stil. Dan zegt er een: dat is eigenlijk heel mooi.']]), kicker: 'De naam', label: 'Kies een naam voor rij negentien', say: 'Een naam moet honderd jaar mee. Zeg hem rustig.' },
      { kind: 'timing', kicker: 'De commissie', help: 'wacht op het knikje', goodAt: 2, tagGood: 'ras-knik', tagLow: 'ras-traag', label: 'Vang alle vier de knikken', say: 'Ze knikken niet tegelijk. Je moet ze om de beurt vangen.', rounds: timingRounds([['De eerste kijkt je aan.', 'Een knik.', 'Een frons, dan toch een knik.'], ['De tweede en de derde overleggen.', 'Twee knikken.', 'Eén knik en een schouderophalen.'], ['De vierde pakt een koekje.', 'Hij knikt met het koekje.', 'Hij knikt na het koekje.']]) },
    ],
  }),
  sideMission({
    mid: 'hogbrug', label: 'Wachten bij de brug', spot: at('musselkanaal'),
    intro: ['In Musselkanaal staat de rijdende winkel van Reinder Smeenge al twintig minuten voor een open ophaalbrug. Er komt geen boot, en de brugwachter doet de brug niet dicht. Achter de wagen staan drie fietsers en een trekker.', 'Doel: ga naar de brug, kies hoe je de brugwachter aanspreekt en geef op de maat het teken als de brug dicht mag.'],
    outro: 'De brug gaat dicht, de trekker rijdt eroverheen en de fietsers klappen. De brugwachter zwaait naar een roeiboot die net onder de brug vandaan komt.',
    timeUp: 'de brug is uit zichzelf dichtgegaan en niemand weet waarom', costRow: ['Doorgelaten', 'Eén wagen met drie fietsers en een trekker'], reward: 130,
    tagRows: { 'brug-maat': ['De brug', 'Dicht op het teken, precies na de roeiboot'], 'brug-vroeg': ['De brug', 'Dicht op een teken dat iets te vroeg kwam, maar het paste'] },
    say: 'Musselkanaal, een ophaalbrug die open blijft en een brugwachter met een reden.',
    stages: [
      { kind: 'goto', target: at('musselkanaal'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de ophaalbrug in Musselkanaal', say: 'De brug staat open, de wagen van Reinder wacht ervoor.' },
      { ...choiceStage('De brugwachter', 'Waarom staat de brug open zonder boot?', [['Is hij kapot?', 'Hij is niet kapot, zegt de brugwachter. Hij is heel, en open.'], ['Wacht u op iemand?', 'Hij kijkt naar beneden, naar het water, en zegt: even nog.'], ['Mag ik even kijken?', 'Je kijkt over de reling. Onder de brug ligt een roeiboot met twee mensen erin.']]), kicker: 'De vraag', label: 'Kies hoe je de brugwachter aanspreekt', say: 'Een brugwachter heeft altijd een reden. Hij zegt hem alleen niet.' },
      { kind: 'timing', kicker: 'Het teken', help: 'zwaai als de roeiboot vrij is', goodAt: 2, tagGood: 'brug-maat', tagLow: 'brug-vroeg', label: 'Geef het teken als de brug dicht mag', say: 'Wacht tot de roeiboot onder de brug uit is.', rounds: timingRounds([['Onder de brug zegt iemand ja.', 'Je wacht, met je hand omhoog.', 'Je zwaait bijna.'], ['De roeiboot draait langzaam.', 'Nog even.', 'Je hand zakt al.'], ['De roeiboot glijdt de vaart op.', 'Je zwaait. De brug gaat dicht.', 'Je zwaait. Net op tijd.']]) },
    ],
  }),
  sideMission({
    mid: 'hogproef', label: 'Drie schaaltjes in Stadskanaal', spot: at('stadskanaal'),
    intro: ['In het centrum van Stadskanaal houdt Annechien Lanting, aardappelteler uit Wildervank, een blinde proeverij: drie schaaltjes, drie aardappels, en niemand weet welke welke is. Het publiek wil weten welk ras het lekkerst is.', 'Doel: ga naar de kraam, kies welk schaaltje je eerst proeft en zet de borden op de maat neer voor het publiek.'],
    outro: 'Het publiek heeft gekozen. Annechien kijkt op haar briefje, wordt stil en lacht dan heel hard.',
    timeUp: 'het publiek heeft de schaaltjes zelf leeggegeten', costRow: ['Geproefd', 'Drie schaaltjes, één duidelijke winnaar'], reward: 130,
    tagRows: { 'proef-netjes': ['De borden', 'Netjes neergezet, geen schaaltje omgegooid'], 'proef-schuif': ['De borden', 'Neergezet, met een beetje schuiven'] },
    say: 'Stadskanaal, een proefkraam en drie aardappels zonder naambordje.',
    stages: [
      { kind: 'goto', target: at('stadskanaal'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de proefkraam van Annechien in Stadskanaal', say: 'Een marktkraam met drie schaaltjes onder een theedoek.' },
      { ...choiceStage('Annechien Lanting', 'Welk schaaltje proef je eerst?', [['Schaaltje A, de gele', 'Stevig en zoet. Iemand achter je zegt: die ken ik ergens van.'], ['Schaaltje B, de bleke', 'Zacht en romig. De rij knikt.'], ['Schaaltje C, de kromme', 'Hij ziet er raar uit en smaakt het best. Het publiek is het met je eens.']]), kicker: 'Het proeven', label: 'Kies welk schaaltje je eerst proeft', say: 'Proef met je ogen dicht. Annechien kijkt toch.' },
      { kind: 'timing', kicker: 'De borden', help: 'zet neer op de tel', goodAt: 2, tagGood: 'proef-netjes', tagLow: 'proef-schuif', label: 'Zet de borden op de maat neer voor het publiek', say: 'Drie borden, drie tellen. Niet morsen.', rounds: timingRounds([['Het eerste bord.', 'Netjes.', 'Een schuifje.'], ['Het tweede bord.', 'Recht voor de oudste proever.', 'Recht voor een hond die niet mag proeven.'], ['Het derde bord.', 'Het publiek applaudisseert al.', 'Het publiek applaudisseert toch.']]) },
    ],
  }),
  sideMission({
    mid: 'hogronde', label: 'De laatste ronde', spot: at('uithuizen'),
    intro: ['Op het Hogeland gaat het gerucht dat Reinder Smeenge vandaag zijn laatste ronde rijdt met De Rollende Toonbank. Bij de borg in Uithuizen staan zijn vaste klanten met een spandoek, en Annechien Lanting is met een zak aardappels uit Wildervank gekomen.', 'Doel: ga naar de borg, kies wat er op het spandoek komt en houd het op de maat omhoog als de wagen de bocht om komt.'],
    outro: 'De wagen komt de bocht om, maar het is een andere wagen: groter, nieuwer, met een koffiehoek achterin. Reinder stapt uit en kijkt verbaasd naar het spandoek.',
    timeUp: 'de wagen is al voorbijgereden en het spandoek staat nog opgerold', costRow: ['Onthaald', 'Een spandoek, een nieuwe wagen en heel veel koffie'], reward: 150,
    tagRows: { 'doek-hoog': ['Het spandoek', 'Hoog en recht, precies toen de wagen de bocht om kwam'], 'doek-scheef': ['Het spandoek', 'Scheef, maar iedereen kon het lezen'] },
    say: 'Uithuizen, de borg, een spandoek en een gerucht over de laatste ronde.',
    nasleep: ['Op het Hogeland zoeken ze altijd handen: kijk bij Bijbanen naar het loonwerk en de bietenoogst.'],
    stages: [
      { kind: 'goto', target: at('uithuizen'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de borg van Uithuizen, waar de klanten wachten', say: 'Twintig mensen, een opgerold spandoek en een zak aardappels.' },
      { ...choiceStage('Annechien Lanting', 'Wat schrijf je op het spandoek?', [['Bedankt, Reinder', 'Kort en goed. Iemand tekent er een krentenbol bij.'], ['Achteraan, alstublieft', 'Iedereen lacht. Dat zegt hij altijd.'], ['Tot volgende week', 'Iemand zegt: dat is wel erg hoopvol. Een ander zegt: daarom juist.']]), kicker: 'Het spandoek', label: 'Kies wat er op het spandoek komt', say: 'Eén regel. Hij moet het vanuit de cabine kunnen lezen.' },
      { kind: 'timing', kicker: 'Het spandoek', help: 'til op als de wagen de bocht om komt', goodAt: 2, tagGood: 'doek-hoog', tagLow: 'doek-scheef', label: 'Houd het spandoek omhoog als de wagen eraan komt', say: 'Niet te vroeg. Hij moet het zien als hij de bocht uit komt.', rounds: timingRounds([['Je hoort een toeter in de verte.', 'Je wacht.', 'Je tilt al een hoek op.'], ['De toeter is dichterbij, maar klinkt anders.', 'Klaar.', 'Het doek wappert.'], ['De wagen komt de bocht om.', 'Het doek staat hoog en recht.', 'Het doek staat, een beetje scheef.']]) },
    ],
  }),
];

// The keepsakes (zijdingen.js format): reversal, heart, keepsake and the message of the figure afterwards.
const ITEMS = {
  hogbeschuit: {
    soort: 'recept', naam: 'Beschuit met aardbeien, uit de kast van Usquert', regel: 'Eén beschuit, een dun laagje boter, aardbeien in plakjes en een snuf suiker. Meteen opeten, anders is het pap.',
    omkering: 'Ze at nooit beschuit: ze kocht elke week een pak zodat Reinder even zou stoppen, want hij weet als eerste al het nieuws van het Hogeland.',
    hart: 'Reinder stopt nu elke dinsdag voor koffie, ook zonder bestelling, en de elf pakken gaan naar de aardbeienmiddag van het dorpshuis.',
    bericht: { van: 'Reinder', tekst: 'Usquert heeft koffie gezet en geen beschuit besteld. Ik heb er toch een pak bij gelegd. Voor de gezelligheid.' },
  },
  hogtoeter: {
    soort: 'voorwerp', naam: 'Het muziekrolletje van de toeter', regel: 'Een oud rolletje met gaatjes. Draai je eraan, dan speelt het vier noten, heel zacht.',
    omkering: 'Het dorp klaagde niet over het lawaai: de klok van de kerk stond stil voor onderhoud, en heel Eenrum keek op de toeter van Reinder hoe laat het was.',
    hart: 'Reinder toetert op dinsdag elk heel uur in Eenrum, en de koster brengt hem daarvoor elke week een krentenbol.',
    bericht: { van: 'Reinder', tekst: 'De kerkklok loopt weer. Ze willen dat ik toch blijf toeteren. Twee klokken, zeggen ze, dan weet je het zeker.' },
  },
  hograsnaam: {
    soort: 'contact', naam: 'Annechien Lanting, aardappelteler', regel: 'Ze belt terug als er een nieuw ras is. Of als de commissie weer vastzit.',
    omkering: 'De commissie was het niet oneens: ze hadden de naam al twee weken, maar ze vonden het vergaderen op het bankje te gezellig om te stoppen.',
    hart: 'De commissie vergadert nu elke week, ook zonder nieuwe rassen, en Annechien zet er een thermoskan koffie naast.',
    bericht: { van: 'Annechien', tekst: 'De commissie heeft een nieuw agendapunt: een tweede bankje. Ze zijn het al drie dagen oneens over de kleur.' },
  },
  hogbrug: {
    soort: 'foto', naam: 'Een aanzoek onder de brug', regel: 'Een roeiboot, twee mensen, één ring en een brugwachter die op de achtergrond zijn neus snuit.',
    omkering: 'De brug zat niet vast en de brugwachter was niet koppig: onder de brug vroeg iemand een geliefde ten huwelijk, en de brugwachter wilde dat ze rustig kon antwoorden.',
    hart: 'Ze zei ja, en ze bestellen hun bruidstaart via de rijdende winkel, met een brug van marsepein erop.',
    bericht: { van: 'Reinder', tekst: 'De bruidstaart is besteld. Met een ophaalbrug erop die open en dicht kan. Ik weet nog niet hoe ik hem moet vervoeren.' },
  },
  hogproef: {
    soort: 'recept', naam: 'Stamppot van het kromme ras', regel: 'Kromme aardappels, een beetje zuurkool, veel boter en een flinke draai peper. Niet pureren: het mag stukjes hebben.',
    omkering: 'Het winnende schaaltje was geen nieuw ras: het was een oude, kromme aardappel van de opa van Annechien, die ze er alleen bij had gezet om de tafel vol te maken.',
    hart: 'Annechien kweekt het oude ras weer, op een eigen rij, met een paaltje waarop staat: krom, maar de beste.',
    bericht: { van: 'Annechien', tekst: 'Het oude ras staat weer in de grond. De commissie wil hem een nieuwe naam geven. Ik heb gezegd dat hij er al een had: lekker.' },
  },
  hogronde: {
    soort: 'voorwerp', naam: 'Een zak Reinders Ronde, eerste oogst', regel: 'Een nieuw ras uit rij twintig, vernoemd naar de ronde van Reinder. De commissie knikte in één keer, voor het eerst.',
    omkering: 'Het was niet zijn laatste ronde: het was de laatste ronde met de oude wagen, en Reinder had het niemand verteld omdat hij de nieuwe als verrassing wilde laten zien.',
    hart: 'De nieuwe wagen heeft een koffiehoek, de klanten blijven nog langer staan, en Annechien noemt haar nieuwste aardappel naar zijn ronde.',
    bericht: { van: 'Reinder', tekst: 'De oude wagen staat nu bij een boer in Usquert, als kippenhok met een toeter. De kippen zijn tevreden. Achteraan, alstublieft.' },
  },
};

// Map icons (24 x 24 line figures, missionicons.js), in the order of the missions.
const ICONS = {
  hogbeschuit: { stroke: 'M4 12a8 4 0 0 0 16 0a8 4 0 0 0-16 0zM4 12v2a8 4 0 0 0 16 0v-2' },
  hogtoeter: { stroke: 'M3 10h4l8-5v14l-8-5H3zM18 9l3-2M18 15l3 2' },
  hograsnaam: { stroke: 'M12 4c4 0 7 3 7 7s-3 9-7 9-7-5-7-9 3-7 7-7zM10 10h.1M14 13h.1' },
  hogbrug: { stroke: 'M2 18h20M4 18v-6h7l6-6M17 6l3 3M2 21c3 1.5 6 1.5 9 0s6-1.5 9 0' },
  hogproef: { stroke: 'M3 14h6M15 14h6M9 14h6M4 14a2.5 3 0 0 0 5 0M10 14a2.5 3 0 0 0 5 0M16 14a2.5 3 0 0 0 5 0' },
  hogronde: { stroke: 'M2 16h20v-6H9l-3 6M7 19a2 2 0 1 0 0 .1M17 19a2 2 0 1 0 0 .1M12 7h8' },
};

// What passers-by near a place say once its story is done (text only, a bubble without a voice; flavour.js asks).
const BARKS = {
  hogbeschuit: ['Dinsdag stopt Reinder hier altijd. Voor de koffie, zegt hij.', 'Er is aardbeienmiddag in het dorpshuis. Met beschuit.'],
  hogtoeter: ['Hoe laat is het? Wacht maar, Reinder toetert zo.', 'Vier noten, zoals vroeger. Dan weet je het.'],
  hograsnaam: ['De commissie vergadert. Niet storen, ze zijn bijna eruit.', 'Rij negentien heeft een naam. Het heeft even geduurd.'],
  hogbrug: ['Hier onder de brug is het gebeurd. Ze zei ja.', 'De brugwachter doet alsof er iets in zijn oog zit.'],
  hogproef: ['Krom, maar de beste. Dat staat op het paaltje.', 'Ik proef nog steeds die kromme. Wat een aardappel.'],
  hogronde: ['De nieuwe wagen heeft een koffiehoek. Ik ga nooit meer weg.', 'Achteraan, alstublieft. Dat zegt hij nog steeds.'],
};

export const PLAINS_ARC = Object.freeze({
  id: 'land', title: 'De Rollende Toonbank', area: 'Hogeland en Veenkoloniën', figure: 'Reinder Smeenge',
  missions: MISSIONS, items: ITEMS, icons: ICONS, barks: BARKS,
});

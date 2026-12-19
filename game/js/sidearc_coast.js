// Side-story arc of the Waddenkust and the Lauwersmeer (#1381): "Het Juttersboek", six small stories of two to four minutes around
// Aukje Dijkema, an invented beachcomber in the harbour of Noordpolderzijl who gives everything the tide brings back a number and returns
// it to its owner. Kapitein Klaas, the skipper from Zoutkamp (canon, owner 19-12), comes back twice; Okke Bakker, an invented man who counts
// the dark at the Lauwersmeer, has one story of his own. The voiced introductions are the optional story steps h9g-jutter and h9g-donker
// (docs/verhaal/nieuw/09-script-zijbogen.md); every mission text here introduces its people again, so the arc also reads without them.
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
export const COAST_SPOTS = {
  noordpolderzijl: [53.43292, 6.58250], // the small harbour of Noordpolderzijl, the quay road (water 11 m)
  zoutkamp: [53.33737, 6.29886],        // the quay of Zoutkamp near the auction (water 13 m)
  lauwersoog: [53.40600, 6.20950],      // the road along the harbour of Lauwersoog (water 5 m)
  lauwersmeer: [53.39702, 6.21934],     // the shore path of the Lauwersmeer south of Lauwersoog (water 6 m)
  hornhuizen: [53.40494, 6.35475],      // the dike road north of Hornhuizen
};
const at = (key, d) => spotAt(COAST_SPOTS, key, d);

const MISSIONS = [
  sideMission({
    mid: 'wadfles', label: 'Een fles in het slik', spot: at('noordpolderzijl'),
    intro: ['In het haventje van Noordpolderzijl woont jutter Aukje Dijkema. Alles wat de zee terugbrengt krijgt bij haar een nummer. Vandaag: een fles met een briefje dat nog nat is.', 'Doel: ga naar Aukje, kies hoe je het briefje droogt en lees het op het goede moment, voordat de inkt weer wegloopt.'],
    outro: 'Het briefje is leesbaar. Aukje schrijft het over in haar boek, met haar mooiste letters, en zet er een nummer bij: 4113.',
    timeUp: 'het tij is gekeerd en het briefje is weer een beetje nat', costRow: ['Gelezen', 'Een briefje uit de zee, droog genoeg'], reward: 120,
    tagRows: { 'fles-scherp': ['Het briefje', 'Elke letter gelezen, ook de krul'], 'fles-vlek': ['Het briefje', 'Gelezen, met één vlek die een hartje kan zijn'] },
    say: 'Noordpolderzijl, een haventje, een fles en een briefje dat iets wil zeggen.',
    stages: [
      { kind: 'goto', target: at('noordpolderzijl'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar jutter Aukje in het haventje van Noordpolderzijl', say: 'Een schuurtje met een bord GEVONDEN. Aukje zit ernaast op een kist.' },
      { ...choiceStage('Jutter Aukje', 'Hoe droog je een briefje dat veertig kilometer gezwommen heeft?', [['In de zon op de steiger', 'De zon doet het werk. Aukje legt er een schelp op tegen de wind.'], ['Tussen twee bladzijden van haar boek', 'Het boek is dik genoeg. Het briefje ligt er warm en plat.'], ['Zachtjes wapperen in de wind', 'Je staat erbij als iemand die een vlag uitlaat. Het werkt.']]), kicker: 'Het drogen', label: 'Kies hoe je het briefje droogt', say: 'Niet wrijven. Een briefje uit zee is verlegen.' },
      { kind: 'timing', kicker: 'Het briefje', help: 'lees als de letters scherp worden', goodAt: 2, tagGood: 'fles-scherp', tagLow: 'fles-vlek', label: 'Lees het briefje op het goede moment', say: 'De inkt komt terug als hij droog wordt. Lees mee.', rounds: timingRounds([['Er staat iets met een L.', 'Lieve zee,', 'Lieve zeep. Dat klopt vast niet.'], ['De tweede regel komt boven.', 'Mag ik alsjeblieft een tweede zandbak?', 'Mag ik alsjeblieft een tweede zandbak, denk je.'], ['Een naam en een eiland.', 'Groetjes van Schiermonnikoog, groep vier.', 'Groetjes, en een tekening van een emmer.']]) },
    ],
  }),
  sideMission({
    mid: 'wadklomp', label: 'Een klomp in het net', spot: at('zoutkamp'),
    intro: ['Kapitein Klaas, de schipper uit Zoutkamp, heeft een klomp in zijn net gevonden. Eén, de linker. In de haven gaat het verhaal al rond dat er ergens iemand op één klomp door het wad loopt.', 'Doel: ga naar Klaas aan de kade, kies waar je naar de eigenaar vraagt en geef de klomp op het goede moment terug.'],
    outro: 'De klomp is terug bij zijn eigenaar, die er meteen weer mee het water op wil. Klaas zegt dat hij dat had kunnen zien aankomen.',
    timeUp: 'de klomp staat nog op de kade en de meeuwen bekijken hem', costRow: ['Teruggegeven', 'Eén klomp, de linker'], reward: 120,
    tagRows: { 'klomp-droog': ['De klomp', 'Droog overhandigd, met het zeiltje er nog aan'], 'klomp-nat': ['De klomp', 'Overhandigd, nadat hij nog één keer te water ging'] },
    say: 'Zoutkamp, de kade, Kapitein Klaas en een klomp die meer gezien heeft dan jij.',
    stages: [
      { kind: 'goto', target: at('zoutkamp'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar Kapitein Klaas aan de kade van Zoutkamp', say: 'Klaas staat bij zijn boot met een klomp in zijn hand, alsof het een vis is.' },
      { ...choiceStage('Kapitein Klaas', 'Waar vraag je in Zoutkamp naar een klomp?', [['Bij de visafslag', 'Daar weten ze de prijs van alles. Een klomp, zeggen ze, is onbetaalbaar.'], ['Op het terras aan de haven', 'Iedereen op het terras heeft twee schoenen aan. Behalve één jongetje.'], ['Bij de kinderen op de steiger', 'De kinderen wijzen allemaal dezelfde kant op. Naar een opa met een lege hand.']]), kicker: 'De eigenaar', label: 'Kies waar je naar de eigenaar vraagt', say: 'Een klomp heeft altijd een tweeling. Zoek de andere.' },
      { kind: 'timing', kicker: 'De klomp', help: 'geef hem als het jongetje kijkt', goodAt: 2, tagGood: 'klomp-droog', tagLow: 'klomp-nat', label: 'Geef de klomp terug aan het jongetje en zijn opa', say: 'Het jongetje heeft de rechter nog. Hij wil ze samen.', rounds: timingRounds([['Het jongetje kijkt naar de boten.', 'Hij ziet de klomp en straalt.', 'Hij kijkt nog naar de boten.'], ['Opa haalt een touwtje uit zijn zak.', 'Het touwtje gaat om de punt.', 'Het touwtje gaat om jouw vinger.'], ['Het jongetje steekt zijn hand uit.', 'De klomp is terug, droog.', 'De klomp is terug, na een duik.']]) },
    ],
  }),
  sideMission({
    mid: 'wadeenden', label: 'Een kist vol eenden', spot: at('lauwersoog'),
    intro: ['Aan de haven van Lauwersoog is een kist aangespoeld met tweehonderd gele badeendjes. Jutter Aukje Dijkema uit Noordpolderzijl wil ze allemaal een nummer geven, maar ze drijven alle kanten op.', 'Doel: ga naar de kade, schep de eendjes op de maat uit het water en tel ze samen met Aukje terug in de kist.'],
    outro: 'Tweehonderd eendjes, en één met een stickertje op zijn buik. Aukje schrijft ze in als één nummer: een vloot is één ding, zegt ze.',
    timeUp: 'de eendjes zijn verder gedreven, richting de pont', costRow: ['Geteld', 'Tweehonderd eendjes, en één winnaar'], reward: 130,
    tagRows: { 'eend-schep': ['De eendjes', 'In drie scheppen binnen, niemand gemist'], 'eend-los': ['De eendjes', 'Binnen, met een paar die liever bleven zwemmen'] },
    say: 'Lauwersoog, de haven en een gele vloot die zichzelf niet kan tellen.',
    stages: [
      { kind: 'goto', target: at('lauwersoog'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de kade van Lauwersoog, waar de eendjes drijven', say: 'Een gele vlek op het water. Aukje staat er met een schepnet naast.' },
      { kind: 'timing', kicker: 'Het schepnet', help: 'schep als de golf ze bij elkaar duwt', goodAt: 2, tagGood: 'eend-schep', tagLow: 'eend-los', label: 'Schep de eendjes uit het water', say: 'Wacht op de golf. Die doet het verzamelen.', rounds: timingRounds([['Een golfje duwt ze samen.', 'Een volle schep.', 'Een schep met water.'], ['Ze drijven in een rij.', 'De hele rij erin.', 'De helft van de rij.'], ['De laatste tien dobberen bij de steiger.', 'Alle tien.', 'Negen, en de tiende springt er zelf in.']]) },
      { kind: 'hold', target: at('lauwersoog', [0.0003, 0.0002]), radius: 12, time: 5, mode: 'foot', ticks: ['Aukje telt hardop. Bij honderdtwaalf begint ze opnieuw.', 'Eén eendje heeft een stickertje: nummer zeven, eerste prijs.'], label: 'Tel de eendjes met Aukje terug in de kist', say: 'Blijf bij de kist. Aukje telt, jij knikt.' },
    ],
  }),
  sideMission({
    mid: 'wadlamp', label: 'Een lamp aan het meer', spot: at('lauwersmeer'),
    intro: ['Aan de oever van het Lauwersmeer woont Okke Bakker, die elke nacht telt hoeveel sterren hij ziet. Hij noemt zichzelf de donkerteller. Op een camperplek brandt sinds kort een lamp die de hele avond aanblijft.', 'Doel: ga naar de camperplek, kies hoe je het vraagt en help de kampeerder op de maat met zijn seintje.'],
    outro: 'Om tien uur gaat de lamp één keer aan en weer uit, en daarna is het meer donker. Okke noteert: heel donker, plus één.',
    timeUp: 'de kampeerder is gaan slapen en de lamp niet', costRow: ['Geregeld', 'Eén lamp, één knipoog per nacht'], reward: 130,
    tagRows: { 'lamp-knip': ['De lamp', 'Eén keer aan, één keer uit, precies op tijd'], 'lamp-twee': ['De lamp', 'Twee keer aan en uit, maar de bedoeling was duidelijk'] },
    say: 'Het Lauwersmeer, een donkerteller en een lamp die iets wil zeggen.',
    stages: [
      { kind: 'goto', target: at('lauwersmeer'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de camperplek aan het Lauwersmeer', say: 'Een camper, een stoeltje en een lamp aan een paal. Okke staat er beleefd naast.' },
      { ...choiceStage('Okke Bakker', 'Hoe vraag je een kampeerder om de lamp uit te doen?', [['Gewoon eerlijk, met een kop koffie', 'De kampeerder schenkt zelf ook in. Dat is een goed begin.'], ['Laat hem eerst de sterren zien', 'Hij kijkt door Okkes verrekijker en zegt een hele tijd niets.'], ['Vraag waarom hij aan is', 'Hij lacht verlegen. Daar zit een verhaal achter, zegt hij.']]), kicker: 'De vraag', label: 'Kies hoe je het vraagt', say: 'Niet boos. Een lamp is nooit uit zichzelf aan.' },
      { kind: 'timing', kicker: 'Het seintje', help: 'druk op de knop op de tel', goodAt: 2, tagGood: 'lamp-knip', tagLow: 'lamp-twee', label: 'Help de kampeerder met het seintje over het water', say: 'Aan de overkant staat iemand te wachten. Eén keer is genoeg.', rounds: timingRounds([['Okke telt af van drie.', 'Aan.', 'Net te vroeg aan.'], ['Over het water gaat een zaklamp aan.', 'Ze ziet het.', 'Ze ziet het toch.'], ['Twee lampjes knipperen terug.', 'Uit. Het meer is donker.', 'Uit, en nog een keer voor de zekerheid.']]) },
    ],
  }),
  sideMission({
    mid: 'wadsok', label: 'Iets grijs op de dijk', spot: at('hornhuizen'),
    intro: ['Bij Hornhuizen belt een fietser naar de reddingspost: er ligt iets grijs en roerloos op de dijk, misschien een zeehond. Jutter Aukje Dijkema uit Noordpolderzijl was toevallig in de buurt en fietst al met haar boek onder de snelbinder.', 'Doel: ga naar de dijk, kies hoe je naderbij komt en kijk op het goede moment wat het is. Rustig en op afstand.'],
    outro: 'Op de dijk ligt geen zeehond maar een grijze sporttas, met twaalf natte sokken erin. Aukje geeft hem nummer 4120 en de fietser een applaus.',
    timeUp: 'de wadlopers zijn al terug en hebben hun tas zelf opgehaald', costRow: ['Opgehelderd', 'Geen zeehond, wel twaalf sokken'], reward: 120,
    tagRows: { 'tas-rustig': ['De dijk', 'Op afstand bekeken, precies zoals het hoort'], 'tas-dichtbij': ['De dijk', 'Iets te dichtbij, maar een tas bijt niet'] },
    say: 'Hornhuizen, de zeedijk en iets grijs dat niet beweegt.',
    stages: [
      { kind: 'goto', target: at('hornhuizen'), mode: 'foot', radius: 14, stop: 1, label: 'Ga naar de zeedijk bij Hornhuizen', say: 'Op de kruin van de dijk ligt iets grijs. De fietser wijst er al van ver naar.' },
      { ...choiceStage('Jutter Aukje', 'Hoe kom je bij een zeehond in de buurt?', [['Niet. Je kijkt door een verrekijker', 'Door de verrekijker ziet het er wel heel erg uit als een tas.'], ['In een grote boog, met de wind mee', 'Je loopt een boog. Het ding verroert zich niet. Er hangt een label aan.'], ['Je belt eerst de reddingspost terug', 'De reddingspost vraagt of de zeehond een rits heeft.']]), kicker: 'De nadering', label: 'Kies hoe je naderbij komt', say: 'Een zeehond op de dijk laat je met rust. Kijk eerst goed.' },
      { kind: 'timing', kicker: 'De verrekijker', help: 'stel scherp op de tel', goodAt: 2, tagGood: 'tas-rustig', tagLow: 'tas-dichtbij', label: 'Stel de verrekijker scherp', say: 'Draai het wieltje tot het beeld klopt.', rounds: timingRounds([['Grijs en rond, het ligt stil.', 'Er zit een hengsel aan.', 'Nog steeds grijs en rond.'], ['Er steekt iets uit.', 'Een sok. Een natte.', 'Iets wolligs.'], ['Er staat een naam op het label.', 'Wadloopgroep De Natte Voet.', 'Wadloopgroep De Natte iets.']]) },
    ],
  }),
  sideMission({
    mid: 'wadbel', label: 'De bel van nummer één', spot: at('noordpolderzijl', [-0.0002, 0.0003]),
    intro: ['Het allereerste nummer in het juttersboek van Aukje Dijkema heeft nog geen eigenaar: een koperen scheepsbel, veertig jaar geleden aangespoeld in Noordpolderzijl. Kapitein Klaas uit Zoutkamp komt toevallig langs.', 'Doel: ga naar het haventje, kies wat je Klaas vraagt en luid de bel op de maat van het tij.'],
    outro: 'De bel hangt aan een paal bij de steiger. Klaas zegt dat hij er niets mee te maken heeft en luidt hem dan toch één keer, heel zacht.',
    timeUp: 'het tij is gekeerd en de bel heeft geduld', costRow: ['Thuisgebracht', 'Nummer één, na veertig jaar'], reward: 150,
    tagRows: { 'bel-tij': ['De bel', 'Op de maat van het tij, drie keer helder'], 'bel-wind': ['De bel', 'Op de maat van de wind, wat ook mag'] },
    say: 'Noordpolderzijl, een koperen bel en een schipper die toevallig langskomt.',
    nasleep: ['Kapitein Klaas zoekt in Zoutkamp altijd nog een handje op het water: kijk bij Bijbanen naar de binnenvaart.'],
    stages: [
      { kind: 'goto', target: at('noordpolderzijl', [-0.0002, 0.0003]), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar het haventje van Noordpolderzijl, naar Aukje en Klaas', say: 'Aukje heeft de bel op de kist gezet. Klaas staat er net iets te nonchalant naast.' },
      { ...choiceStage('Kapitein Klaas', 'Wat vraag je een schipper over een bel van veertig jaar geleden?', [['Of hij deze bel kent', 'Klaas kijkt naar de horizon en zegt: ik ken veel bellen.'], ['Hoe zijn eerste boot heette', 'Klaas zegt de naam. Aukje wrijft over de bel. Dezelfde naam staat erop.'], ['Niets. Je wacht gewoon', 'Na een minuut zegt Klaas uit zichzelf: die is van mij.']]), kicker: 'De vraag', label: 'Kies wat je Klaas vraagt', say: 'Klaas praat pas als niemand erom vraagt. Bijna.' },
      { kind: 'timing', kicker: 'De bel', help: 'luid hem als de golf de steiger raakt', goodAt: 2, tagGood: 'bel-tij', tagLow: 'bel-wind', label: 'Luid de bel op de maat van het tij', say: 'Drie slagen. Eén voor Klaas, één voor Aukje, één voor de zee.', rounds: timingRounds([['De eerste golf.', 'Een heldere slag.', 'Een dofje.'], ['De tweede golf, iets hoger.', 'Hij galmt over het slik.', 'Hij galmt een beetje scheef.'], ['De derde golf raakt de steiger.', 'Drie slagen. Het haventje luistert.', 'Drie slagen, en een meeuw die meedoet.']]) },
    ],
  }),
];

// The keepsakes (zijdingen.js format): reversal, heart, keepsake and the message of the figure afterwards.
const ITEMS = {
  wadfles: {
    soort: 'voorwerp', naam: 'Het flessenbriefje van groep vier', regel: 'Gedroogd tussen twee bladzijden. Er staat een emmer op, en een zandbak die heel groot is getekend.',
    omkering: 'Het briefje was geen noodkreet en geen liefdesbrief: het was een verlanglijstje van een klas op Schiermonnikoog, die een tweede zandbak wilde.',
    hart: 'Aukje stuurt met de boot een emmer zand van de wal naar het eiland, en de klas schrijft terug dat het eiland nu ook iets van het vasteland heeft.',
    bericht: { van: 'Aukje', tekst: 'Groep vier heeft geantwoord. Met een fles, natuurlijk. Hij lag vanochtend in het slik. Nummer 4114.' },
  },
  wadklomp: {
    soort: 'foto', naam: 'De klompenvloot van Zoutkamp', regel: 'Twee klompen met een zeiltje aan een touw, een opa en een jongetje op de steiger, en Klaas die doet alsof hij niet kijkt.',
    omkering: 'De klomp was niet van iemand die door het wad liep: het was een bootje van een opa en een kleinzoon, met een zeiltje, dat zich had losgetrokken.',
    hart: 'Opa knoopt nu een langer touw aan elke klomp, en Klaas houdt elke zaterdag een stuk kade vrij voor de klompenvloot.',
    bericht: { van: 'Kapitein Klaas', tekst: 'De klompenvloot is uitgebreid. Drie klompen nu, en een laars als vlaggenschip. Ik mag alles, maar dit mocht ik niet zeggen.' },
  },
  wadeenden: {
    soort: 'voorwerp', naam: 'Eendje nummer zeven', regel: 'Geel, een beetje verbleekt, met een sticker op zijn buik: eerste prijs, eendenrace.',
    omkering: 'De eendjes waren geen verloren lading van een groot schip: het was de eendenrace van een dorpsfeest aan de overkant, en de wind had de finish verplaatst.',
    hart: 'Het dorpsfeest maakt Lauwersoog voortaan de officiële finish, en de haven krijgt elk jaar een wedstrijd die niemand hoeft te roeien.',
    bericht: { van: 'Aukje', tekst: 'Het dorpsfeest belde. Ze willen de winnaar terug voor de foto. Ik heb gezegd dat hij bij jou logeert.' },
  },
  wadlamp: {
    soort: 'contact', naam: 'Okke Bakker, de donkerteller', regel: 'Bellen mag, maar niet na tien uur. Dan telt hij.',
    omkering: 'De lamp brandde niet uit slordigheid: de kampeerder seinde elke avond naar zijn vrouw aan de overkant, die op een andere camping stond omdat ze allebei de beste plek wilden.',
    hart: 'Ze seinen nu één keer om tien uur en doen dan het licht uit, en sinds deze week staan ze op dezelfde camping, op de op één na beste plek.',
    bericht: { van: 'Okke', tekst: 'Vannacht: heel donker, plus één knipoog. Ik heb het knipoogje bij de sterren geteld. Dat mag van mij.' },
  },
  wadsok: {
    soort: 'voorwerp', naam: 'Eén droge sok', regel: 'Gewassen en gevouwen door Aukje. De andere elf gingen terug naar de groep, deze bleef over.',
    omkering: 'Op de dijk lag geen zeehond in nood: het was de sokkentas van een wadloopgroep, die hem had laten liggen om lichter terug te lopen.',
    hart: 'De wadloopgroep heeft nu een vaste plek op de dijk voor de tas, met een bordje: geen zeehond, wel sokken.',
    bericht: { van: 'Aukje', tekst: 'De Natte Voet heeft geteld en mist er nog steeds één. Ze zeggen dat hij nu van jou is. Hou hem maar.' },
  },
  wadbel: {
    soort: 'foto', naam: 'Aukje en Klaas onder de bel', regel: 'Hij kijkt de andere kant op, zij lacht. Tussen hen hangt nummer één, eindelijk thuis.',
    omkering: 'Klaas was de bel nooit kwijtgeraakt: hij gooide hem veertig jaar geleden zelf overboord, de dag dat zijn eerste boot naar een museum ging, zodat de zee ook iets van hem had.',
    hart: 'Klaas geeft de bel aan Aukje, en wie in Noordpolderzijl iets komt terughalen, mag hem nu één keer luiden.',
    bericht: { van: 'Kapitein Klaas', tekst: 'Aukje luidt de bel elke keer als iemand iets komt halen. Vandaag vier keer. Ik was er toevallig steeds bij.' },
  },
};

// Map icons (24 x 24 line figures, missionicons.js), in the order of the missions.
const ICONS = {
  wadfles: { stroke: 'M10 3h4v3l2 3v11H8V9l2-3zM10 13h4' },
  wadklomp: { stroke: 'M3 15h13c3 0 5-2 5-4h-6l-2-3H6l-3 4zM9 8V4l4 4' },
  wadeenden: { stroke: 'M6 14a5 4 0 0 0 10 0zM14 11a2.5 2.5 0 1 1 3-3h3l-2 2M4 19c3 1.5 6 1.5 9 0s6-1.5 9 0' },
  wadlamp: { stroke: 'M12 3v4M8 7h8l-1 6H9zM12 13v8M5 4l1 1M19 4l-1 1' },
  wadsok: { stroke: 'M8 3h6v8l4 5a3 3 0 0 1-4 4l-6-6zM8 7h6' },
  wadbel: { stroke: 'M12 3v2M7 16V11a5 5 0 0 1 10 0v5l2 2H5zM10 20h4' },
};

// What passers-by near a place say once its story is done (text only, a bubble without a voice; flavour.js asks).
const BARKS = {
  wadfles: ['Aukje heeft weer post uit zee gehad. Met een tekening.', 'Op Schiermonnikoog hebben ze nu twee zandbakken, hoor ik.'],
  wadklomp: ['Zaterdag vaart de klompenvloot weer. Kom op tijd.', 'Die laars is het vlaggenschip. Niet aankomen.'],
  wadeenden: ['Hier is de finish van de eendenrace. Officieel.', 'Nummer zeven heeft gewonnen, zeggen ze. Waar is hij nu?'],
  wadlamp: ['Om tien uur gaat er aan de overkant één lampje aan. Daarna niks meer.', 'Okke zegt dat het vannacht heel donker wordt.'],
  wadsok: ['Geen zeehond. Wel sokken. Staat op het bordje.', 'Die wadlopers laten hun tas nu altijd hier liggen.'],
  wadbel: ['Als je hier iets terugbrengt, mag je de bel luiden.', 'Klaas komt vaker langs dan hij zegt.'],
};

export const COAST_ARC = Object.freeze({
  id: 'kust', title: 'Het Juttersboek', area: 'Waddenkust en Lauwersmeer', figure: 'Aukje Dijkema',
  missions: MISSIONS, items: ITEMS, icons: ICONS, barks: BARKS,
});

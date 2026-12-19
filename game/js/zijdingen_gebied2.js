// De omkering, het hart, het ding en het bericht van de twee bogen uit missionsdata_zij_gebied2.js (#1383 stad, #1384 Westerkwartier en
// Gorecht), in het formaat van zijdingen.js (sjabloon docs/ZIJVERHAAL-SJABLOON.md). zijdingen.js voegt ze achter de bestaande toe, in de
// volgorde van ZIJ_GEBIED2_DEFS; scripts/zijdingen_test.mjs bewaakt dat de lijsten gelijk lopen. Alleen achteraan toevoegen.
//
// De boog zit in de berichten: elke bijfiguur stuurt na afloop een kort "Ik bel je nog", en samen vormen de zes dingen per gebied een
// verzameling van één zomer (vier soorten: voorwerp, foto, recept, contact). Puur: geen DOM, geen wereld; tekst zonder stem (besluit 16).
// Samen spelen: per speler (#429), zoals zijdingen.js: wie meedoet krijgt het ding in zijn eigen verzameling, een kijkende gast niets.

export const ZIJDINGEN_GEBIED2 = Object.freeze({
  // ---- de stad: het grootste dorp van het noorden ----
  stkaasweger: {
    soort: 'recept', naam: 'Het broodje van Gerbrich', regel: 'Oude kaas, een dun laagje mosterd, een plak appel, en er niet te lang over praten.',
    omkering: 'De keurmeester kwam niet om te keuren: hij was al dertig jaar haar vaste klant en wilde eindelijk weten waarom zijn kaas thuis altijd zwaarder was dan op het bonnetje.',
    hart: 'Bij de kraam hangt nu een bordje: een ons extra, voor de gezelligheid. Op zaterdag snijdt de keurmeester mee.',
    bericht: { van: 'Gerbrich', tekst: 'De keurmeester heeft de weegschaal opnieuw afgesteld. Op een ons extra. Hij zegt dat het nu officieel is.' },
  },
  stwoonboot: {
    soort: 'foto', naam: 'De Vlijt in vol ornaat', regel: 'Elf vlaggetjes, één geranium, en in de hoek een raam aan de overkant waar iemand zwaait.',
    omkering: 'Obbe deed niet mee om te winnen: hij versierde zijn boot elk jaar voor zijn buurvrouw aan de overkant, die haar raam zelden uit komt en er de hele zomer naar kijkt.',
    hart: 'Dit jaar hangt aan haar raam ook een vlaggetje, en de jury geeft ze samen een oorkonde voor de mooiste overkant.',
    bericht: { van: 'Obbe', tekst: 'Ze vroeg of ik volgend jaar een lijn naar haar raam span. Met vlaggetjes. Ik zei ja voordat ik had gerekend.' },
  },
  stspandoek: {
    soort: 'voorwerp', naam: 'Een strook van het spandoek', regel: 'Er staat alleen TROUW op, van trouwen. Menko zegt dat het ook over de club gaat.',
    omkering: 'Het spandoek was niet voor de club: er stond een aanzoek op aan Janna, en Menko had nooit durven vragen of hij haar naam goed had gespeld.',
    hart: 'Janna zei ja op de tribune, tussen twee inworpen in, en het hele vak zong haar naam, bijna goed.',
    bericht: { van: 'Menko', tekst: 'Ze zei ja, en de club speelde gelijk. Ik weet niet wat ik mooier vind. Zeg dat niet tegen Janna.' },
  },
  stzonnewijzer: {
    soort: 'foto', naam: 'De schaduw op de twaalf', regel: 'Een muur, een streep en een horloge dat kwart over zegt. Hiltje staat er lachend naast.',
    omkering: 'De zonnewijzer liep niet achter: Hiltje zette hem al jaren een kwartier later, zodat de tuin een kwartier langer open bleef voor wie altijd net te laat kwam.',
    hart: 'Bij de ingang hangt nu een bordje: deze tuin loopt een kwartier achter, met opzet. Er komen meer mensen net op tijd.',
    bericht: { van: 'Hiltje', tekst: 'Er kwam vandaag iemand om vijf over sluitingstijd. Ze bleef tot twintig over. Ik heb niks gezegd.' },
  },
  stlampionnen: {
    soort: 'recept', naam: 'De marinade van Tonko', regel: 'Zoet, zuur en een scheut geduld. Volgens Tonko is geduld het enige wat je niet bij de slager haalt.',
    omkering: 'Tonko was niet koppig: hij wachtte met aansteken op de buurvrouw van nummer elf, die elk jaar pas laat thuiskomt van haar avonddienst.',
    hart: 'Het straatfeest begint voortaan om half tien, en niemand in de straat vindt dat nog raar.',
    bericht: { van: 'Tonko', tekst: 'Ze was dit jaar twintig minuten te vroeg thuis. We hebben toch gewacht. Voor de traditie.' },
  },
  strondleiding: {
    soort: 'contact', naam: 'Fokko Lanting, stadsgids', regel: 'Hij neemt altijd op. Hij vraagt eerst waar je staat en dan wie er naast je woont.',
    omkering: 'Fokko gaf geen rondleiding langs gebouwen: hij wees bij elk huis aan wie er woonde en wie die zomer een hand kon gebruiken.',
    hart: 'Twee toeristen bleven een week langer om te helpen sjouwen, en Fokko noemt het de beste rondleiding die hij nooit heeft gegeven.',
    bericht: { van: 'Fokko', tekst: 'Volgende week loop ik de route weer. Er is een stop bijgekomen: jouw stoep. Ik zeg er alleen bij dat je helpt.' },
  },
  // ---- het Westerkwartier en het Gorecht: groen, rustig, vol gekheid ----
  wkkloostertuin: {
    soort: 'recept', naam: 'Kloosterthee van Siena', regel: 'Munt, citroenmelisse en een blad dat ze niet wil noemen. Je proeft het pas na de tweede slok.',
    omkering: 'De bordjes waren niet per ongeluk in de war: Siena haalde ze zelf door elkaar, om te zien wie er echt naar de planten kijkt in plaats van naar de bordjes.',
    hart: 'Wie nu een bordje terugzet, krijgt een kop thee en een plek op de bank tussen de kruiden, en de bank is altijd vol.',
    bericht: { van: 'Siena', tekst: 'Er heeft vandaag een kind drie bordjes goed gezet. Ik heb het een kop thee gegeven en de bordjes weer verwisseld.' },
  },
  wktoerclub: {
    soort: 'voorwerp', naam: 'Een kartonnen pijl van de toerclub', regel: 'Hij wijst naar links. Harko zegt dat links voor jou altijd de goede kant is.',
    omkering: 'De pijlen waren niet omgedraaid door een grappenmaker: Harko had ze zelf verzet, omdat de dijk te steil was voor zijn vrouw Wobbien en hij dat niet hardop wilde zeggen.',
    hart: 'De toerclub rijdt voortaan de vlakke route langs het kanaal en heeft hem de Wobbienroute genoemd, met een bord.',
    bericht: { van: 'Harko', tekst: 'Wobbien reed vandaag voorop. Ze vond de route te vlak en wil volgende week de dijk. Ik zeg niks meer.' },
  },
  wkmolen: {
    soort: 'contact', naam: 'Aafke Tiemens, molenaar', regel: 'Bel haar als het waait. Ze neemt op met: welke kant?',
    omkering: 'Aafke was niet bang om te zakken: ze was al drie jaar geslaagd, maar deed elk jaar opnieuw examen omdat de examinator haar opa is en hij anders niet langskomt.',
    hart: 'Opa komt nu elke zaterdag, ook zonder examen, met de thermosfles koffie die hij vroeger op de molen dronk.',
    bericht: { van: 'Aafke', tekst: 'Het waait uit het westen. Opa zegt dat hij het al wist. Dat zei hij vorige week ook, toen het oost was.' },
  },
  wkstilleles: {
    soort: 'foto', naam: 'Twee zeilers en geen wind', regel: 'Een stil meer, een slap zeil en twee mensen die niet terug wilden. De mooiste foto van de zomer.',
    omkering: 'Het bootje lag niet stil door gebrek aan wind: de twee leerlingen wilden nog niet terug, omdat ze midden op het meer eindelijk eens met rust werden gelaten.',
    hart: 'Roelina geeft nu elke week een les zonder les: een uur stil liggen op het meer. Er is een wachtlijst.',
    bericht: { van: 'Roelina', tekst: 'De stille les zit vol. Er meldde zich een stel dat zei dat ze gewoon vrienden zijn. Ik heb ze in hetzelfde bootje gezet.' },
  },
  wkcourgette: {
    soort: 'recept', naam: 'Courgettesoep van Truus en de buurman', regel: 'Hij doet de courgette, zij de rest. Over het zout zijn ze het nooit eens geworden.',
    omkering: 'De courgette was niet geruild of betoverd: de buurman had hem elke avond water gegeven, omdat Truus op vakantie leek en hij niet wilde dat ze zou verliezen.',
    hart: 'Truus en de buurman schrijven zich voortaan samen in, met één courgette en twee namen op het briefje.',
    bericht: { van: 'Truus', tekst: 'We hebben gewonnen. De jury vroeg wie van ons de tuinman was. We zeiden allebei de ander.' },
  },
  wkvlieger: {
    soort: 'voorwerp', naam: 'Een vliegerstaart met strikjes', regel: 'Twaalf strikjes, één voor elke zondag dat het lukte. Het dertiende strikje is van jou.',
    omkering: 'Fenneke wilde de vlieger niet hoog krijgen: ze liet hem zien aan haar broer in de flat aan de overkant, en voor zijn raam was laag precies hoog genoeg.',
    hart: 'Haar broer hangt nu elke zondag een laken uit het raam als antwoord, en de buren denken dat het een geheime code is.',
    bericht: { van: 'Fenneke', tekst: 'Hij hing vandaag twee lakens uit. Ik weet niet wat dat betekent. Ik heb teruggevlogen, in een acht.' },
  },
});

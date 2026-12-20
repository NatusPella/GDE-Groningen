// De loopbaanhoofdstukken H6 (voetbal, de dorpsclub), H7 (vervoer), H8 (water) en H10 (boer en horeca) als SPEELBARE stappen (29-11,
// 40-uurbrief): per hoofdstuk vijf diensten van elk 15 tot 30 minuten, met echte rondes van de bestaande bijbanen (sidejobs.js),
// treinritten, wedstrijden en trainingen van de voetbalcarrière (football_count.js). Elke stap is het doeltype `dienst` (story.js GOALS.dienst):
// naar de plek, de scène daar, de rondes, dan het rangmoment (scène `<id>.2`). Geen eigen engine: de bijbaan betaalt en geeft de loopbaanpunten
// zoals altijd; de stap is af als de rondes gedaan zijn. De scènes staan in docs/verhaal/nieuw/09-script-u40-loopbanen.md, de regie in
// cutscenes_u40_loopbanen.js.
//
// Saves: alles `added: true` met dezelfde `mootAfter` als de buren (een oude save voorbij het invoegpunt telt ze als gedaan, storyarc.js). Geen
// beloning, kosten, `loopbanen` of `unlocks`: de stap verandert niets aan de poort of de geldkromme. Het blok staat achter een bestaande stap
// (de sleutel van LOOPBAAN_BLOKKEN); storyarc_nieuw.js voegt het daar in.
// Samen spelen: een verhaalstap is per speler (#429); de rondes tellen in de eigen bijbaan van deze speler, de wereld van de host hoeft er niets voor te doen.

const D = (id, part, title, goal, o) => ({ id, part, kind: 'activity', title, goal, built: true, silent: true, added: true, scenes: [id, id + '.2'], ...o });

// plekken die al in de regie zijn gecontroleerd (cutscenes_h4h6.js, cutscenes_h7h10.js)
const WARFFUM = { to: 'het sportpark van De Hoekers', at: [53.39321, 6.55685], r: 150 };
const VEENDAM = { to: 'het sportpark in Veendam', at: [53.1085, 6.8636], r: 250 };
const BUSSTATION = { to: 'het busstation', at: [53.2108, 6.5648], r: 300 };
const WINSUM = { to: 'de bushalte in Winsum', at: [53.33306, 6.51619], r: 400 };
const PERRON = { to: 'perron 1 van Station Groningen', at: [53.21113, 6.56436], r: 250 };
const STEIGER = { to: 'de rondvaartsteiger bij de Diepenring', at: [53.2126, 6.5671], r: 300 };
const HAVEN = { to: 'de haven van Zoutkamp', at: [53.3377, 6.2986], r: 300 };
const SLUIS = { to: 'de sluis bij Zoutkamp', at: [53.33435, 6.29310], r: 300 }; // 29-11: 9 m naar het westen, de weg langs de sluis: het oude punt lag in het waterstuk van vaarnet_fixes (gat), de reis zette de groep in het water
const ERF = { to: 'het erf bij Siddeburen', at: [53.24336, 6.86586], r: 200 };
// canonbesluit 5 (13-12): Tante Aaltjes bieten en balen liggen op haar eigen erf, hoeve Zeldenrust (zelfde plek als h5d-melken); Siddeburen is het erf van Anneke
const ZELDENRUST = { to: 'hoeve Zeldenrust bij Warffum', at: [53.3951, 6.5372], r: 250 };
const EUROBORG = { to: 'de Euroborg', at: [53.20526, 6.58856], r: 300 };

const G = (plek, id, extra) => ({ type: 'dienst', ...plek, scene: id, rang: id + '.2', ...extra });

export const LOOPBAAN_BLOKKEN = {
  // H6 Het veld: de dorpsclub (voetbal). Tessa speelt, Tammo helpt.
  V3: [
    D('h6x-training', 'romp', 'Drie keer trainen', G(VEENDAM, 'h6x-training', { telling: 'training', rounds: 3 }), { mootAfter: 'M11', player: 'anita',
      lead: ['T', 'Eppo wil drie trainingen van je, in Veendam. Eerst de basis, zegt hij, dan pas het plezier.'] }),
    D('h6x-oefenduel', 'romp', 'Het eerste oefenduel', G(VEENDAM, 'h6x-oefenduel', { telling: 'wedstrijd', rounds: 1 }), { mootAfter: 'M11', player: 'anita',
      lead: ['T', 'Zaterdag is het oefenduel, Veendam uit. Eppo zet jou op links. Speel de wedstrijd, het is maar een oefenduel.'] }),
    D('h6x-folders', 'romp', 'Folders voor de sponsor', G(WARFFUM, 'h6x-folders', { job: 'krantenwijk', rounds: 3 }), { mootAfter: 'M11',
      lead: ['T', 'Albert Teuben wil folders van de sponsor in de brievenbussen van Warffum. Drie rondes, zegt hij, en de kantine krijgt nieuwe shirts.'] }),
    D('h6x-kantine', 'romp', 'Soep voor de kantine', G(WARFFUM, 'h6x-kantine', { job: 'fietssoep', rounds: 3 }), { mootAfter: 'M11',
      lead: ['T', 'Na de training wil het hele team soep. De kantine van De Hoekers heeft geen keuken, dus wij fietsen. Drie rondes.'] }),
    D('h6x-bekerduel', 'romp', 'Het bekerduel', G(WARFFUM, 'h6x-bekerduel', { telling: 'wedstrijd', rounds: 2 }), { mootAfter: 'M11', player: 'anita',
      lead: ['T', 'De beker begint. Twee wedstrijden, zegt Eppo. Hilbrand staat langs de lijn met zijn schrift.'] }),
  ],
  // H7 De dienst: vervoer
  D3: [
    D('h7x-spoor', 'romp', 'Met Jochem op het perron', G(PERRON, 'h7x-spoor', { telling: 'trein', rounds: 2 }), { mootAfter: 'M11',
      lead: ['A', 'Jochem Luiken wil dat je twee ritten per trein maakt en zegt wat je ziet. Hij wacht op perron 1.'] }),
    D('h7x-schoolrit', 'romp', 'De zomercursus', G(BUSSTATION, 'h7x-schoolrit', { job: 'schoolrit', rounds: 3 }), { mootAfter: 'M11',
      lead: ['A', 'Annemarie: de zomercursus heeft een bus tekort. Drie ritten met studenten en tassen. Neem de koffie van Dries mee.'] }),
    D('h7x-nachttaxi', 'romp', 'Een taxi in de nacht', G(BUSSTATION, 'h7x-nachttaxi', { job: 'taxinacht', rounds: 3 }), { mootAfter: 'M11',
      lead: ['A', 'De centrale heeft drie nachtritten, en niemand die ze wil. Mevrouw Wassink wil als eerste mee.'] }),
    D('h7x-lijn', 'romp', 'Een volle lijndienst', G(WINSUM, 'h7x-lijn', { job: 'lijn', rounds: 3 }), { mootAfter: 'M11',
      lead: ['A', 'Annemarie heeft het rooster volgeschreven: drie ritten op de lijn Winsum. Dries kijkt mee vanaf de bank.'] }),
    D('h7x-dienstrooster', 'romp', 'De sleutel van Dries', G(WINSUM, 'h7x-dienstrooster', { job: 'lijn', rounds: 4 }), { mootAfter: 'M11',
      lead: ['A', 'Dries is weer op de been en wil dat je de laatste vier ritten van de week rijdt. Dan geeft hij je de sleutel van de kantine.'] }),
  ],
  // H8 Het water
  'h8-rubberboot': [
    D('h8x-rondvaart', 'romp', 'De rondvaart op volle toeren', G(STEIGER, 'h8x-rondvaart', { job: 'rondvaart', rounds: 3 }), { mootAfter: 'M11',
      lead: ['A', 'Noor heeft drie volle boten geboekt op de Diepenring en Wiebe zit nog op de steiger. Jij vaart.'] }),
    D('h8x-tour', 'romp', 'De lange tour', G(STEIGER, 'h8x-tour', { job: 'rondvaarttour', rounds: 3 }), { mootAfter: 'M11',
      lead: ['A', 'Noor wil de lange tour proberen, met verhalen over elke brug. Drie keer, zegt ze, dan kent ze ze zelf ook.'] }),
    D('h8x-veer', 'romp', 'De veerdienst', G(HAVEN, 'h8x-veer', { job: 'veerdienst', rounds: 3 }), { mootAfter: 'M11',
      lead: ['T', 'Klaas heeft een veerdienst voor je, vanuit Lauwersoog. Hij zegt dat het makkelijker is dan sturen met een rubberboot. Hij liegt.'] }),
    D('h8x-wad', 'romp', 'Een zeeschip naar het Wad', G(HAVEN, 'h8x-wad', { job: 'zeeschipwad', rounds: 2 }), { mootAfter: 'M11',
      lead: ['T', 'Klaas kent een loods in Lauwersoog die een tweede hand zoekt. Twee tochten naar de Waddenzee, met een groot schip.'] }),
    D('h8x-binnenvaart', 'romp', 'Drie vrachten door de sluis', G(SLUIS, 'h8x-binnenvaart', { job: 'binnenvaart', rounds: 3 }), { mootAfter: 'M11',
      lead: ['A', 'Lammert wil drie vrachten door de sluis bij Zoutkamp. Dina weet precies hoe laat je er moet zijn. Ze zegt het vooraf.'] }),
  ],
  // H10 De stad reageert: boer en horeca (de erven en de standplaatsen)
  'h10-bestelling': [
    D('h10x-bieten', 'staart', 'Bieten voor Tante Aaltje', G(ZELDENRUST, 'h10x-bieten', { job: 'bietenoogst', rounds: 3 }), {
      lead: ['A', 'Tante Aaltje heeft bieten die van het land moeten voor het weer omslaat. Drie rondes. Ze zet thee klaar.'] }),
    D('h10x-balen', 'staart', 'Balen op de wagen', G(ZELDENRUST, 'h10x-balen', { job: 'balenrit', rounds: 3 }), {
      lead: ['T', 'Er liggen balen op het erf van Zeldenrust die naar de schuur moeten. Drie ritten met de trekker.'] }),
    D('h10x-boerderij', 'staart', 'Een dag op het erf', G(ERF, 'h10x-boerderij', { job: 'boerderij', rounds: 3 }), {
      lead: ['A', 'Mijn moeder wil zien wat jij kunt op het erf bij Siddeburen. Drie rondes boerenwerk, en zij kijkt vanuit de keukendeur.'] }),
    D('h10x-stand', 'staart', 'De stand bij het stadion', G(EUROBORG, 'h10x-stand', { job: 'snackwagen', rounds: 3, draai: { job: 'snackwagen', klant: 'Sander', praatjes: ['Sander meet de rij met een duimstok.', 'Sander: dit noem ik doorstroming.', 'Sander schrijft iets op. Het lijkt een cijfer.'] } }), {
      lead: ['T', 'Jelle huurt Sander in voor een stand bij het stadion en heeft er een bord gehangen. Bak drie klanten goudbruin achter het luik.'] }),
    D('h10x-feest', 'staart', 'Het stadsfeest', G(EUROBORG, 'h10x-feest', { job: 'studentenfeest', rounds: 3 }), {
      lead: ['A', 'Het stadsfeest begint en de studenten zoeken schenkers. Drie rondes. Sander noemt het netwerken.'] }),
  ],
};

// de ids in volgorde, voor tests en de duurtabel
export const LOOPBAAN_IDS = Object.values(LOOPBAAN_BLOKKEN).flat().map((s) => s.id);

// het korte doel per stap voor de doelbalk (stepdoel.js): een werkwoordelijke zin van hoogstens 44 tekens
export const LOOPBAAN_DOEL = {
  'h6x-training': 'Doe drie trainingen in Veendam',
  'h6x-folders': 'Doe drie rondes folders in Warffum',
  'h6x-oefenduel': 'Doe het oefenduel in Veendam',
  'h6x-kantine': 'Fiets drie rondes soep naar de kantine',
  'h6x-bekerduel': 'Doe twee bekerwedstrijden in Warffum',
  'h7x-lijn': 'Rijd drie ritten op de lijn Winsum',
  'h7x-schoolrit': 'Rijd drie ritten voor de zomercursus',
  'h7x-nachttaxi': 'Rijd drie nachtritten met de taxi',
  'h7x-spoor': 'Maak twee treinritten met Jochem',
  'h7x-dienstrooster': 'Rijd vier ritten voor Dries',
  'h8x-rondvaart': 'Vaar drie rondvaarten op de Diepenring',
  'h8x-tour': 'Vaar drie keer de lange tour met Noor',
  'h8x-veer': 'Vaar drie keer met de veerdienst',
  'h8x-wad': 'Vaar twee keer naar de Waddenzee',
  'h8x-binnenvaart': 'Vaar drie vrachten door de sluis',
  'h10x-bieten': 'Doe drie rondes bieten op Zeldenrust',
  'h10x-balen': 'Rijd drie ritten balen naar de schuur',
  'h10x-boerderij': 'Doe drie rondes boerenwerk op het erf',
  'h10x-stand': 'Doe drie rondes bij de stand bij het stadion',
  'h10x-feest': 'Doe drie rondes schenken op het stadsfeest',
};

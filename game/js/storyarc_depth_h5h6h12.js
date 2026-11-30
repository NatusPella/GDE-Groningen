// Verhaaldiepte voor H5 (het erf), H6 (het veld) en H12 (de bal) (29-11, docs/VERHAAL-DIEPTE-PLAN-29-11.md): vijftien nieuwe hoofdlijnstappen met
// de id-voorvoegsels h5d-, h6d- en h12d-. Alleen bestaande doeltypes, geen nieuwe engine:
//   dienst     (story.js GOALS.dienst) naar de plek, de scène daar, dan `rounds` rondes van een bijbaan of wedstrijden/trainingen van de voetbalcarrière,
//              dan de afrekening (scène `<id>.2`): een ochtend op het erf, het hooi voor Foppe, de training van Eppo en de invaller bij De Hoekers
//   reis       een korte scène op een plek (Joost en de duif, de sleutel van de rode auto, Hilbrand, de handschoen, de plattegrond, de avond ervoor)
//   landmarks  een zoektocht met herkenningspunten (rond het erf, rond Baflo, rond het museum)
//   sideJob    drie rondes bezorgen voor Henk
// De stappen zijn hoofdlijn (geen ketenstap in career_chains_data.js): de speler speelt ze altijd. Ze geven geen beloning, kosten of ontgrendeling: de bijbaan
// betaalt zijn eigen loon per ronde, zodat de geldcurve van het verhaal gelijk blijft (docs/SPEELDUUR-29-11.md, Geld). Scenes: docs/verhaal/nieuw/09-script-diepte-erf-veld.md,
// regie: cutscenes_depth_h5h6h12.js; nieuwe regels hebben nog geen opname (docs/verhaal/TTS-NIEUW-29-11-diepte-erf-veld.md).
// Saves: alles `added: true` met dezelfde `mootAfter` als de buren (storyarc.js stepDone): een oude save voorbij het invoegpunt telt ze als gedaan
// (scripts/storymigratie_diepte_erf_veld_test.mjs).
// Samen spelen: een verhaalstap is per speler (#429): wie de stap speelt ziet de scène lokaal, telt zijn eigen rondes, wedstrijden en trainingen en krijgt zijn
// eigen loon en loopbaanpunten; een gast speelt de bijbaan in de wereld van de host. Wie wegvalt of later aansluit houdt wat hij verdiende; niets gaat over het net
// en niets staat in een save behalve de stap zelf.

const OUD_VOOR = ['M04', 'M06', 'M07', 'M08'];
const A = (id, part, title, goal, o = {}) => ({ id, part, kind: 'activity', title, goal, built: true, silent: true, added: true, ...o });
const reis = (to, at, r, id) => ({ type: 'reis', to, at, r, scene: id });
const dienst = (to, at, r, id, extra) => ({ type: 'dienst', to, at, r, scene: id, rang: id + '.2', ...extra });
const H5A = { mootAfter: 'M10', mootNot: OUD_VOOR }; // voor M10 in de lijn (zoals h5-mand, h5-ypie)
const H56 = { mootAfter: 'M11', mootNot: OUD_VOOR };
const H12 = { mootAfter: 'M11' };

const PLEK = {
  erfNaast: { to: 'het erf naast hoeve Zeldenrust', at: [53.3951, 6.5372], r: 250 },
  foppe: { to: 'het loonbedrijf bij Uithuizen', at: [53.406, 6.67], r: 300 },
  dorpsplein: { to: 'het dorpsplein van Warffum', at: [53.39193, 6.56081], r: 150 },
  hoekers: { to: 'het sportpark van De Hoekers', at: [53.39321, 6.55685], r: 150 },
  veendam: { to: 'het sportpark in Veendam', at: [53.1085, 6.8636], r: 250 },
  bureau: { to: 'het politiebureau', at: [53.21569, 6.57254], r: 250 },
  knalpot: { to: 'Garage Knalpot in Haren', at: [53.173, 6.605], r: 450 },
};

// FLAT_AT (flat_location.js) komt als parameter binnen, zodat dit bestand niets importeert
export function diepteBlokken(FLAT_AT) {
  const flat = { to: 'de flat in Paddepoel', at: FLAT_AT, r: 250 };
  return {
    // H5: na de koffie bij Tessa's ouders komt Joost langs; Ypie en Foppe laten de speler echt werken; de sleutel en de zoektocht sluiten af
    J3: [
      A('h5d-joost', 'romp', 'Een duif op een helm', reis(flat.to, flat.at, flat.r, 'h5d-joost'), { ...H5A, scenes: ['h5d-joost'],
        lead: ['A', 'Veldkamp belde: er staat een agent op een fiets voor ons portiek, met een duif op zijn helm. Hij zoekt een mand. Even naar huis.'] }),
    ],
    'h5-ypie': [
      A('h5d-melken', 'romp', 'Een ochtend op het erf', dienst(PLEK.erfNaast.to, PLEK.erfNaast.at, PLEK.erfNaast.r, 'h5d-melken', { job: 'boerderij', rounds: 3 }), { ...H5A, scenes: ['h5d-melken', 'h5d-melken.2'],
        lead: ['A', 'Ypie zegt dat het erf om zes uur begint, en dat wij mogen meedoen. Kalfjes, hekken, erf: drie klussen bij boerderij De Zonnehoek. Ik ken dit werk, jij leert het.'],
        done: ['T', 'Het erf is gedaan, en ik weet nu van wie de eieren zijn. Zeg het nog niet tegen Geesje.'] }),
    ],
    'h5-weer': [
      A('h5d-hooi', 'romp', 'Een droge dag, volgens Foppe', dienst(PLEK.foppe.to, PLEK.foppe.at, PLEK.foppe.r, 'h5d-hooi', { job: 'balenrit', rounds: 3 }), { ...H5A, scenes: ['h5d-hooi', 'h5d-hooi.2'],
        lead: ['T', 'Foppe voorspelt een bui om vier uur en wil het hooi eerder binnen. Bij het loonbedrijf bij Uithuizen heeft drie ritten voor ons klaarstaan. Hij zegt dat het droog blijft, tot de middag.'],
        done: ['A', 'Het hooi is droog binnen. Foppe stuurt een zak aardappelen en een voorspelling.'] }),
    ],
    'h5-oogstfeest': [
      A('h5d-sleutel', 'romp', 'De sleutel van de rode auto', reis(PLEK.dorpsplein.to, PLEK.dorpsplein.at, PLEK.dorpsplein.r, 'h5d-sleutel'), { ...H56, scenes: ['h5d-sleutel'],
        lead: ['T', 'De boerenmarkt in Warffum begint zo, en de kratten zijn te zwaar om te lopen. Kom naar het dorpsplein: Tammo heeft iets voor je.'] }),
      A('h5d-rond', 'romp', 'Rond het erf', { type: 'landmarks', at: [53.3951, 6.5372], r: 2200, n: 4, to: 'de omgeving van Zeldenrust' }, { ...H56,
        lead: ['A', 'Als het erf van ons is, willen we het land eromheen kennen. Kerken, molens, een borg: ga vier plekken in de buurt van Zeldenrust zien.'],
        done: ['T', 'Vier plekken gezien. Het erf ligt niet alleen: het hoort bij het dorp eromheen.'] }),
    ],
    // H6: de training van Eppo, de invaller, Hilbrand, de handschoen en een zoektocht rond Baflo
    V1: [
      A('h6d-tactiek', 'romp', 'Suikerklontjes en een koekenpan', dienst(PLEK.hoekers.to, PLEK.hoekers.at, PLEK.hoekers.r, 'h6d-tactiek', { telling: 'training', rounds: 2 }), { ...H56, player: 'anita', scenes: ['h6d-tactiek', 'h6d-tactiek.2'],
        lead: ['T', 'Eppo legt tactiek uit met suikerklontjes en een koekenpan. Hij wil twee trainingen van je, vóór zondag. Ik draag de tas.'] }),
    ],
    'h6-scheids': [
      A('h6d-invaller', 'romp', 'De invaller', dienst(PLEK.hoekers.to, PLEK.hoekers.at, PLEK.hoekers.r, 'h6d-invaller', { telling: 'wedstrijd', rounds: 2 }), { ...H56, player: 'anita', scenes: ['h6d-invaller', 'h6d-invaller.2'],
        lead: ['T', 'Zondag bij De Hoekers: de linksbuiten ligt eruit, en Eppo zet jou op links. Twee wedstrijden, competitie en beker. Ik sta bij het hek met je tas.'] }),
      A('h6d-hilbrand', 'romp', 'De verslaggever', reis(PLEK.hoekers.to, PLEK.hoekers.at, PLEK.hoekers.r, 'h6d-hilbrand'), { ...H56, scenes: ['h6d-hilbrand'],
        lead: ['T', 'Hilbrand, de verslaggever, schrijft over De Hoekers. Hij wil de linksbuiten spreken, en de regelaar achter de spits. Kom naar het sportpark.'] }),
    ],
    V2: [
      A('h6d-handschoen', 'romp', 'De handschoen van Femke', reis(PLEK.veendam.to, PLEK.veendam.at, PLEK.veendam.r, 'h6d-handschoen'), { ...H56, player: 'anita', scenes: ['h6d-handschoen'],
        lead: ['T', 'Femke staat in Veendam in de goal en heeft een vraag over een handschoen. Ik weet niet welke. Naar het sportpark.'] }),
    ],
    'h6-cafe': [
      A('h6d-baflo', 'romp', 'Een rondje om Baflo', { type: 'landmarks', at: [53.3589, 6.5011], r: 1500, n: 3, to: 'de omgeving van Baflo' }, { ...H56,
        lead: ['T', 'Het dorpstoernooi is bij Baflo. Albert zegt dat wie de omgeving niet kent, de bal kwijtraakt. Ga drie plekken rond Baflo zien.'],
        done: ['A', 'Drie plekken rond Baflo gezien. Als het toernooi komt, weet je waar je de bal naartoe schopt.'] }),
    ],
    // H12: Joost te laat, de plattegrond, de camerarondes, gereedschap voor Henk en de avond ervoor
    'h12y-bewaking': [
      A('h12d-joost', 'kop', 'Drie minuten te laat', reis(PLEK.bureau.to, PLEK.bureau.at, PLEK.bureau.r, 'h12d-joost'), { ...H12, scenes: ['h12d-joost'],
        lead: ['A', 'Hilda wil weten waarom het alarm van het museum altijd drie minuten na de bewaker afgaat. Zij en agent Joost wachten bij het politiebureau.'] }),
    ],
    'h12-henk': [
      A('h12d-plattegrond', 'kop', 'De plattegrond', reis(PLEK.knalpot.to, PLEK.knalpot.at, PLEK.knalpot.r, 'h12d-plattegrond'), { ...H12, scenes: ['h12d-plattegrond'],
        lead: ['T', 'Henk heeft de gangen van het museum met krijt getekend. Jij leest de plattegrond, ik houd de ladder. Naar Haren.'] }),
      A('h12d-rondes', 'kop', 'De camerarondes', { type: 'landmarks', at: [53.2126, 6.5742], r: 1200, n: 4, to: 'de buurt rond het museum' }, { ...H12,
        lead: ['A', 'De camera kijkt negen seconden naar links en negen naar rechts. Henk wil dat we de buurt rond het museum kennen: ga vier plekken in de buurt zien.'],
        done: ['T', 'Vier plekken rond het museum gezien. De buurt kennen we nu zo goed als de plattegrond.'] }),
      A('h12d-gereedschap', 'kop', 'Gereedschap voor Henk', { type: 'sideJob', job: 'bezorger', rounds: 3 }, { ...H12,
        lead: ['A', 'Henk heeft een ladder, krijt en een zender nodig en geen tijd om ze te halen. Een bezorgdienst brengt het: drie rondes, geen kwijt.'],
        done: ['T', 'Alles bij Henk afgeleverd: ladder, krijt, zender. Hij zei niks. Dat is zijn dank.'] }),
    ],
    'h12y-oogtv': [
      A('h12d-avond', 'kop', 'De avond ervoor', reis(flat.to, flat.at, flat.r, 'h12d-avond'), { ...H12, scenes: ['h12d-avond'],
        lead: ['T', 'Morgen is het zover. Kom nog even naar het portiek: ik wil de rugzak met je doorlopen.'] }),
    ],
  };
}

// het korte doel per stap voor de doelbalk (stepdoel.js): een werkwoordelijke zin van hoogstens 44 tekens
export const DIEPTE_DOEL = {
  'h5d-joost': 'Ga naar de flat: agent Joost wacht',
  'h5d-melken': 'Ga werken op het erf naast Zeldenrust',
  'h5d-hooi': 'Rij drie ritten hooi voor Foppe',
  'h5d-sleutel': 'Ga naar het dorpsplein van Warffum',
  'h5d-rond': 'Zoek vier plekken rond Zeldenrust',
  'h6d-tactiek': 'Doe twee trainingen voor Eppo',
  'h6d-invaller': 'Ga spelen bij De Hoekers: twee wedstrijden',
  'h6d-hilbrand': 'Ga naar Hilbrand bij het sportpark',
  'h6d-handschoen': 'Ga naar Femke in Veendam',
  'h6d-baflo': 'Zoek drie plekken rond Baflo',
  'h12d-joost': 'Ga naar Hilda en Joost bij het bureau',
  'h12d-plattegrond': 'Ga naar de plattegrond bij Henk',
  'h12d-rondes': 'Zoek vier plekken rond het museum',
  'h12d-gereedschap': 'Breng drie rondes gereedschap rond',
  'h12d-avond': 'Ga naar het portiek voor de avond ervoor',
};

// het plan (storysteps.js): per stap het doel, de dagboekregel en wat de speler daarna weet; hoofdstuk en gebied
const p = (id, ch, area, goal, fn, knows) => ({ id, ch, area, goal, fn, figure: null, knows });
export const DIEPTE_PLAN = {
  J3: [p('h5d-joost', 5, 'stad', 'Ga naar het portiek in Paddepoel voor agent Joost.', 'Joost Ensing, fietspatrouille, zoekt een mand en heeft een duif op zijn helm; Veldkamp zegt Zo.', 'De politie van de buurt is vriendelijk en komt altijd een beetje te laat.')],
  'h5-ypie': [p('h5d-melken', 5, 'hogeland', 'Werk drie klussen op het erf van Ypie.', 'Kalfjes, hekken en het erf; Tessa ziet dat de eieren van Hindrik Oma Trijntjes eieren zijn.', 'De eieren van het erf zijn dezelfde als die van Oma Trijntje.')],
  'h5-weer': [p('h5d-hooi', 5, 'hogeland', 'Rij drie ritten hooi voor Foppe.', 'Foppe voorspelt een bui om vier uur; het hooi is er voor drieën af.', 'Op een erf telt het weer, en Foppe heeft het bijna altijd goed.')],
  'h5-oogstfeest': [
    p('h5d-sleutel', 5, 'hogeland', 'Geef Tessa de sleutel van de rode auto op het dorpsplein.', 'Tammo legt de sleutel in Tessa\'s hand, met één regel over het stuur.', 'Tammo vertrouwt Tessa zijn auto toe, en dat zegt veel.'),
    p('h5d-rond', 5, 'hogeland', 'Zie vier plekken rond het erf van Zeldenrust.', 'Kerken, molens en een borg rond het erf: het land hoort bij het dorp.', 'Het erf ligt in een dorp met kerken, molens en een borg.'),
  ],
  V1: [p('h6d-tactiek', 6, 'hogeland', 'Doe twee trainingen met Eppo op het sportpark.', 'Eppo legt tactiek uit met suikerklontjes en een koekenpan; Tammo draagt de bidon.', 'Tessa leert zonder bal te lopen.')],
  'h6-scheids': [
    p('h6d-invaller', 6, 'hogeland', 'Speel twee wedstrijden als invaller bij De Hoekers.', 'De linksbuiten ligt eruit en Tessa valt in; Femke staat in de goal.', 'Femke is de keeper en Tessa een echte linksbuiten.'),
    p('h6d-hilbrand', 6, 'hogeland', 'Spreek Hilbrand, de verslaggever, bij het sportpark.', 'Hilbrand schrijft dat Tammo de regelaar achter de spits is.', 'De krant ziet wat Tessa en Tammo samen doen.'),
  ],
  V2: [p('h6d-handschoen', 6, 'veenkolonien', 'Ga naar Femke op het sportpark in Veendam.', 'Femke ziet Tessa\'s handschoen in Tammo\'s jaszak; Tessa zegt: hou hem maar.', 'Tammo bewaart Tessa\'s handschoen, met haar toestemming.')],
  'h6-cafe': [p('h6d-baflo', 6, 'hogeland', 'Zie drie plekken rond Baflo.', 'Albert zegt dat wie de omgeving niet kent, de bal kwijtraakt.', 'Het dorpstoernooi speelt zich af rond Baflo.')],
  'h12y-bewaking': [p('h12d-joost', 12, 'stad', 'Ga naar het politiebureau voor Hilda en Joost.', 'Joost is drie minuten te laat voor het alarm; Hilda citeert artikel twaalf.', 'De politie komt drie minuten na het alarm.')],
  'h12-henk': [
    p('h12d-plattegrond', 12, 'stad', 'Ga naar de plattegrond bij Henk in Haren.', 'Henk toont de gaten tussen de camerarondes; Tammo houdt de ladder, Tessa leest.', 'De camera kijkt negen seconden naar elke kant.'),
    p('h12d-rondes', 12, 'stad', 'Zie vier plekken rond het museum.', 'De buurt rond het museum in kaart: waar de camera niet kijkt.', 'De buurt rond het museum is bekend.'),
    p('h12d-gereedschap', 12, 'stad', 'Bezorg drie rondes gereedschap voor Henk.', 'Ladder, krijt en zender komen bij Henk.', 'Henk heeft alles wat hij nodig heeft.'),
  ],
  'h12y-oogtv': [p('h12d-avond', 12, 'stad', 'Ga naar het portiek voor de avond voor de kraak.', 'Tessa pakt de rugzak en het kaartje van de Kiezelweek; Tammo draagt de ladder.', 'Het wordt vannacht ernst.')],
};

// de ids in volgorde van het plan, voor tests
export const DIEPTE_IDS = Object.keys(DIEPTE_DOEL);

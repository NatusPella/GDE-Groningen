// Verhaaldiepte voor H7 (De dienst), H8 (Het water) en H15 (De wagen), 29-11 (docs/VERHAAL-DIEPTE-PLAN-29-11.md): 15 extra hoofdlijnstappen met de
// id-voorvoegsels d7x-, d8x- en d15x-. Acht zijn korte scènes (docs/verhaal/nieuw/09-script-diepte-dienst-water.md, regie in cutscenes_depth_service_ships.js),
// zeven zijn speelblokken: rondes van een bestaande bijbaan (story.js GOALS.sideJob met `goal.rounds`) of een verkenning van herkenningspunten (GOALS.landmarks).
// Het zijn HOOFDLIJNstappen: ze staan niet in career_chains_data.js, dus de speler speelt ze ook zonder 'dieper' te kiezen (de ketenstappen h7x- en h8x- zijn de
// optionele verdieping). Geen eigen engine en geen nieuwe verhaallogica: Wiebe is hoorbaar vanaf H7, het rood-blauwe touwtje, het horloge dat gepand wordt
// en de naam Tam & Tes zijn de motieven uit de bijbel (par. 4.3 en Voorwerpen in de wereld).
// Opgeslagen: alleen de stap zelf. Oude saves: alles `added: true` met dezelfde `mootAfter` als de buren (storyarc.js ADDED_STEPS); een save voorbij het
// invoegpunt telt ze als gedaan. Geen beloning, kosten of unlocks uit het verhaal: de bijbaan betaalt zijn eigen loon per ronde, dus de geldkromme verandert niet.
// Samen spelen: een reisstap en de rondes zijn per speler (#429); een gast die meedoet telt zijn eigen rondes en krijgt zijn eigen loon en loopbaanpunten;
// de scènes zijn lokaal en niets gaat over het net; wie wegvalt of later aansluit houdt zijn eigen stand.

const A = (id, part, title, goal, o = {}) => ({ id, part, kind: 'activity', title, goal, built: true, silent: true, added: true, ...o });
const reis = (to, at, r, scene) => ({ type: 'reis', to, at, r, scene });
const job = (j, rounds) => ({ type: 'sideJob', job: j, rounds });

// plekken die al in de regie van een eerdere stap zijn gecontroleerd (cutscenes_h7h10.js, cutscenes_h11h16.js, cutscenes_akte5.js)
const WINSUM = ['de bushalte in Winsum', [53.33306, 6.51619], 400];
const BUSSTATION = ['het busstation', [53.2108, 6.5648], 300];
const STEIGER = ['de rondvaartsteiger bij de Diepenring', [53.2126, 6.5671], 300];
const RUSTPUNT = ['de kade bij het Rustpunt', [53.23975, 6.56735], 300];
const SLUIS = ['de sluis bij Zoutkamp', [53.33435, 6.29310], 300];
const HERESTRAAT = ['de Herestraat', [53.21584, 6.56827], 250];
const HOOGKERK = ['een loods in Hoogkerk', [53.2158, 6.4850], 450];
const place = ([to, at, r], scene) => reis(to, at, r, scene);

const H7 = { mootAfter: 'M11' };
const H8 = { mootAfter: 'M11' };

export const DIEPTE_BLOKKEN = {
  // H7 De dienst: mevrouw Wassink, Wiebe hoorbaar, Dries' koffiekan en het rooster van Tessa
  'h7-toren': [
    A('d7x-wassink', 'romp', 'De laatste bus voor mevrouw Wassink', place(WINSUM, 'd7x-wassink'), { ...H7, scenes: ['d7x-wassink'],
      lead: ['A', 'Mevrouw Wassink staat bij de halte in Winsum met bloemen en een probleem: haar zus wordt negentig en de bus rijdt te laat. Ga erheen.'] }),
    A('d7x-wassinkrit', 'romp', 'Op tijd in Baflo', { ...job('lijn', 3), draai: { job: 'lijn', klant: 'Mevrouw Wassink', praatjes: ['Mevrouw Wassink kijkt op haar horloge, en dan op het jouwe.', 'Mevrouw Wassink: op tijd is een mening.', 'Mevrouw Wassink stapt uit en bedankt de bus.'] } }, { ...H7,
      lead: ['T', 'Dries zegt: gewoon de lijn rijden, maar op tijd, en zonder te schudden. Drie ritten, en mevrouw Wassink zit achterin met haar bloemen.'],
      done: ['A', 'Drie ritten, en mevrouw Wassink stapte in Baflo uit met alle bloemen nog heel. Dries stuurt een duim.'] }),
    A('d7x-megafoon', 'romp', 'Een stem op de Diepenring', place(STEIGER, 'd7x-megafoon'), { ...H7, scenes: ['d7x-megafoon'],
      lead: ['A', 'Annemarie zegt dat je de schipper van de rondvaart op de Diepenring al van ver hoort. Kom, we kijken even wie dat is.'] }),
    A('d7x-koffie', 'romp', 'De koffiekan van Dries', { ...job('bezorger', 3), draai: { job: 'bezorger', klant: 'Dries', praatjes: ['Een kan met een deksel dat niet past.', 'Dries: schenk niet te vol, dat doet de bus voor je.', 'Dries: een kan koffie is een dienstrooster in vloeistof.'] } }, { ...H7,
      lead: ['A', 'Dries heeft zijn koffiekan bij de centrale laten staan en wil hem thuis. Wij nemen hem mee op drie bezorgrondes; wat onderweg moet, nemen we ook mee.'],
      done: ['T', 'De koffiekan staat weer bij Dries thuis en hij zegt niets. Dat is zijn manier van bedanken.'] }),
    A('d7x-rooster', 'romp', 'Een goed koppel op de lijn', place(BUSSTATION, 'd7x-rooster'), { ...H7, scenes: ['d7x-rooster'],
      lead: ['T', 'Annemarie wil het rooster van Dries opnieuw laten maken, en Tessa heeft er een pen voor. Naar het busstation.'] }),
    A('d7x-noodlijn', 'romp', 'Het nieuwe rooster rijden', job('lijn', 2), { ...H7,
      lead: ['T', 'Annemarie hangt het rooster van Tessa op en vraagt of wij de eerste twee ritten rijden. Het noodnummer hangt erbij.'],
      done: ['A', 'Twee ritten volgens het nieuwe rooster, en niemand hoefde het noodnummer te bellen. Annemarie lacht.'] }),
  ],
  // H8 Het water: Wiebe's heup en de megafoon, de eerste vaart, het Reitdiep, het touwtje
  Z1: [
    A('d8x-heup', 'romp', "Wiebe's kruk en de megafoon", place(STEIGER, 'd8x-heup'), { ...H8, scenes: ['d8x-heup'],
      lead: ['T', 'Wiebe zit sinds gisteren op de bank aan de steiger. Hij heeft een kruk, een koelzakje en een mening. Even langs.'] }),
  ],
  Z2: [
    A('d8x-eerstevaart', 'romp', 'De eerste vaart met de Drie Zusters', place(RUSTPUNT, 'd8x-eerstevaart'), { ...H8, scenes: ['d8x-eerstevaart'],
      lead: ['A', 'Lammert wil vandaag de eerste echte vaart met De Drie Zusters. De kade bij het Rustpunt, vroeg in de ochtend.'] }),
    A('d8x-vaart', 'romp', 'Twee vrachten door de sluis', job('binnenvaart', 2), { ...H8,
      lead: ['T', 'Lammert zegt dat je sturen leert door te varen. Twee vrachten met De Drie Zusters door de sluis. Hij kijkt over mijn schouder.'],
      done: ['A', 'Twee vrachten gevaren, zonder het riet te raken. Lammert noemde dat een goed begin.'] }),
  ],
  Z3: [
    A('d8x-reitdiep', 'romp', 'Het Reitdiep verkennen', { type: 'landmarks', at: [53.28, 6.42], r: 9000, n: 4, to: 'het Reitdiep' }, { ...H8,
      lead: ['A', 'Lammert wil dat wij het Reitdiep kennen voordat we erop varen. Zoek vier herkenningspunten langs het water: een kerk, een molen, een brug of een toren.'],
      done: ['T', 'Vier punten langs het Reitdiep. Nu weet ik waar de bocht zit.'] }),
  ],
  'h8-rubberboot': [
    A('d8x-touwtje', 'romp', 'Een touwtje bij de sluis', place(SLUIS, 'd8x-touwtje'), { ...H8, scenes: ['d8x-touwtje'],
      lead: ['T', 'Dina vraagt of we even bij de sluis langskomen. Ze heeft iets voor Tessa, zegt ze, en het is klein.'] }),
  ],
  // H15 De wagen: het horloge in de la, de naam op het bord, de eerste bak en de proefdag
  M22: [
    A('d15x-pand', 'ontzet', 'Een horloge in de la', place(HERESTRAAT, 'd15x-pand'), { scenes: ['d15x-pand'],
      lead: ['T', 'Het luik moet betaald, en ik weet wat ik daarvoor heb. Sjabbe in de Herestraat neemt zoiets aan.'] }),
  ],
  'h15-brief': [
    A('d15x-tamtes', 'ontzet', 'Tam en Tes', place(HOOGKERK, 'd15x-tamtes'), { scenes: ['d15x-tamtes'],
      lead: ['A', 'Henk wil weten hoe de wagen heet voordat hij de kwast pakt. Naar de loods in Hoogkerk.'] }),
  ],
  F2: [
    A('d15x-eerstebak', 'ontzet', 'De eerste bak', { ...job('snackwagen', 3), draai: { job: 'snackwagen', klant: 'Oma Trijntje', praatjes: ['Niet te donker. Goudbruin, zoals vroeger.', 'Een beetje zout, geen zakje vol.', 'Dat ruikt als de keuken van vroeger.'] } }, {
      lead: ['A', 'Het beslag van Oma, de friteuse van Henk en een rij die niet wil wachten. Achter het luik van de wagen op de Grote Markt: bak drie klanten goudbruin.'],
      done: ['T', 'Drie rondes gebakken. De eerste bak is gelukt, al ruiken we er een uur naar.'] }),
    A('d15x-proefdag', 'ontzet', 'Een proefdag met de wagen', { ...job('snackwagen', 4), draai: { job: 'snackwagen', klant: 'Henk', praatjes: ['Hij kijkt naar de friteuse en knikt een halve millimeter.', 'Hij proeft. Hij zegt niks. Dat is een goed teken.', 'Hij pakt zelf een servetje. Dat is een toespraak.', 'Hij loopt weg en komt terug met zijn zus.'] } }, {
      lead: ['T', 'Henk wil een proefdag met de wagen: vier klanten bedienen achter het luik, met alles wat uit de loopbanen kwam. Hij kijkt, en zegt niks.'],
      done: ['A', 'Vier klanten bediend, en niemand klaagde. Henk zei dat het een goede dag was. Voor Henk is dat een toespraak.'] }),
  ],
};

const DIEPTE_IDS = Object.values(DIEPTE_BLOKKEN).flat().map((s) => s.id);

// het korte doel per stap voor de doelbalk (stepdoel.js): een werkwoordelijke zin van hoogstens 44 tekens
export const DIEPTE_DOEL = {
  'd7x-wassink': 'Ga naar de halte in Winsum',
  'd7x-wassinkrit': 'Rijd drie ritten, op tijd naar Baflo',
  'd7x-megafoon': 'Ga naar de steiger aan de Diepenring',
  'd7x-koffie': 'Doe drie bezorgrondes voor Dries',
  'd7x-rooster': 'Ga naar het busstation voor het rooster',
  'd7x-noodlijn': 'Rijd twee ritten op het nieuwe rooster',
  'd8x-heup': 'Ga naar Wiebe op de steiger',
  'd8x-eerstevaart': 'Ga naar de kade bij het Rustpunt',
  'd8x-vaart': 'Vaar twee vrachten door de sluis',
  'd8x-reitdiep': 'Zoek vier plekken langs het Reitdiep',
  'd8x-touwtje': 'Ga naar de sluis bij Zoutkamp',
  'd15x-pand': 'Ga naar Sjabbe in de Herestraat',
  'd15x-tamtes': 'Ga naar de loods in Hoogkerk',
  'd15x-eerstebak': 'Doe drie rondes bij de snackbar',
  'd15x-proefdag': 'Doe vier rondes met de proefwagen',
};

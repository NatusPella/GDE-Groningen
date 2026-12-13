// Het plan (storysteps.js) van de twintig loopbaandiensten van H6, H7, H8 en H10 (storyarc_loopbanen.js): per stap het doel, de dagboekregel
// en wat de speler daarna weet. Data en niets anders; storysteps.js voegt elk blok achter de laatste stap van zijn hoofdstuk in.
// Samen spelen: een stap is per speler (#429); zie storyarc_loopbanen.js.
const p = (id, ch, area, goal, fn, knows, extra = {}) => ({ id, ch, area, goal, fn, figure: null, knows, ...extra });

export const PLAN_BLOKKEN = {
  6: [
    p('h6x-training', 6, 'veenkolonien', 'Train drie keer met Eppo op het sportpark in Veendam.', 'Eppo leert Tessa de basis van de linksbuiten; Tammo houdt de bidons.', 'Tessa traint echt mee en Tammo draagt de bidons.'),
    p('h6x-oefenduel', 6, 'veenkolonien', 'Speel het eerste oefenduel in Veendam.', 'Eppo zet Tessa op links; Hilbrand schrijft pas na afloop wat hij ervan vindt.', 'Tessa is een talent dat nog niet weet dat ze snel is.'),
    p('h6x-folders', 6, 'hogeland', 'Bezorg drie rondes folders van de sponsor in Warffum.', 'Albert Teuben laat de folders van de sponsor bezorgen voor de nieuwe shirts.', 'De Hoekers draaien op folders, soep en buren.'),
    p('h6x-kantine', 6, 'hogeland', 'Fiets drie rondes soep naar de kantine van De Hoekers.', 'De kantine heeft geen keuken; Tammo en Tessa fietsen de soep.', 'De club eet door hun werk.'),
    p('h6x-bekerduel', 6, 'hogeland', 'Speel twee bekerwedstrijden voor De Hoekers.', 'Heel Warffum komt kijken; Hilbrand zegt dat ze een groter veld verdient.', 'Tessa is geen invaller meer; Veendam is de volgende stap.'),
  ],
  7: [
    p('h7x-spoor', 7, 'stad', 'Maak twee treinritten met Jochem op perron 1.', 'Jochem Luiken laat Tessa kijken wie er in de trein zit en waar ze naartoe gaan.', 'Een trein draait om mensen, niet om de dienstregeling.'),
    p('h7x-schoolrit', 7, 'westerkwartier', 'Rijd drie schoolritten voor de zomerschool.', 'De zomerschool heeft een bus tekort; achtentwintig kinderen en evenveel rugzakken.', 'Een rustige, zachte rit maakt een lijnchauffeur.'),
    p('h7x-nachttaxi', 7, 'stad', 'Rijd drie nachtritten met de taxi.', 'Mevrouw Wassink gaat naar haar zus aan de overkant van de stad.', 'De nacht is een eigen dienst met eigen klanten.'),
    p('h7x-lijn', 7, 'hogeland', 'Rijd drie ritten op de lijn Winsum.', 'Annemarie schrijft het rooster vol; Dries kijkt mee vanaf de bank.', 'Tessa en Tammo rijden de lijn echt, op tijd.'),
    p('h7x-dienstrooster', 7, 'hogeland', 'Rijd vier ritten, de laatste van de week.', 'Dries is terug op de been en geeft de sleutel van de kantine van de dienst.', 'Tessa en Tammo horen bij de dienst; de kantine is van hen.'),
  ],
  8: [
    p('h8x-rondvaart', 8, 'stad', 'Vaar drie volle rondvaarten op de Diepenring.', 'Noor heeft drie boten geboekt; Wiebe geeft vanaf de steiger advies.', 'De rondvaart is een vak: laag onder de brug en lachen.'),
    p('h8x-tour', 8, 'stad', 'Vaar drie keer de lange tour met Noor.', 'Noor vertelt bij elke brug een verhaal; drie bruggen bestaan niet.', 'Een tour draait om de verhalen, niet om de bruggen.'),
    p('h8x-veer', 8, 'waddenkust', 'Vaar drie keer met de veerdienst.', 'Klaas laat de veerboot varen en telt de fietsen.', 'Een veer is een dienstregeling met water.'),
    p('h8x-wad', 8, 'waddenkust', 'Vaar twee keer met het zeeschip naar de Waddenzee.', 'De loods van Lauwersoog zegt het kort: houd je aan het vaarwater.', 'Een groot schip vraagt een kleine stem aan de marifoon.'),
    p('h8x-binnenvaart', 8, 'waddenkust', 'Vaar drie vrachten door de sluis bij Zoutkamp.', 'Dina houdt de tijden bij; Lammert zegt dat ze te vroeg waren.', 'De sluis maakt van elke vracht een afspraak.'),
  ],
  10: [
    p('h10x-bieten', 10, 'veenkolonien', 'Rooi drie rondes bieten voor Tante Aaltje.', 'Tante Aaltje zet thee klaar; Tammo is de man van de thee.', 'Het erf werkt met zijn eigen klok.'),
    p('h10x-balen', 10, 'veenkolonien', 'Rijd drie ritten balen naar de schuur.', 'De balen moeten droog, ook als het niet regent.', 'Een trekker is een middel, geen doel.'),
    p('h10x-boerderij', 10, 'veenkolonien', 'Doe drie rondes boerenwerk op het erf bij Siddeburen.', "Tessa's moeder kijkt vanuit het keukenraam en knikt.", 'De ouders van Tessa kijken mee en knikken.'),
    p('h10x-stand', 10, 'stad', 'Bak drie klanten goudbruin bij de stand naast de Euroborg.', 'Jelle meet de rij en vindt hem binnen de vergunning.', 'Een stand is een loopbaan en een rij.'),
    p('h10x-feest', 10, 'stad', 'Schenk drie rondes op het stadsfeest.', 'Sander noemt het netwerken; Hilbrand schrijft het op.', 'De stad feest met hen mee.'),
  ],
};

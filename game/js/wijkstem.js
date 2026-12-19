// Wijken met een eigen stem (#1671): elke wijk heeft een toon, en wie er woont zegt dat. Voorbijgangers hadden overal dezelfde groet, dus de
// Oosterpoort klonk als het Paddepoel. Hier staat per wijk een karakter (kort, in het Nederlands, zonder echte personen of bedrijven) en
// wat een passant er in die wijk bij zegt. Puur en zonder wereld, klok of toeval (de aanroeper geeft de worp); de namen zijn die van
// stad.json meta.neighbourhoodPoints (zie ook de wijkregels in banterlines.js). Een wijk zonder stem is geen fout: dan groet iedereen gewoon.
// Samen spelen: lokaal bij wie de passant ziet; de wijk volgt uit de plek van de speler (districtat.js), niet uit de host.
const STEMMEN = {
  Binnenstad: { toon: 'druk', regels: ['Het is hier weer een drukte van jewelste, hè.', 'Martinitoren staat er nog, dus alles is goed.', 'Zoveel fietsen, en nergens een plek.'] },
  Oosterpoort: { toon: 'studentikoos', regels: ['Er is vanavond weer een optreden, kom je?', 'Hier is alles een kwartier later dan afgesproken.', 'Mijn fiets? Die staat op het podium.'] },
  Paddepoel: { toon: 'gemoedelijk', regels: ['Paddepoel is gewoon de beste wijk.', 'Hier groet je elkaar nog, hè.', 'Een flat met uitzicht op de volgende flat.'] },
  Selwerd: { toon: 'nuchter', regels: ['Het is hier rustig. Dat bevalt me wel.', 'Mooi weer voor een rondje om de flat.', 'Wij redden ons wel, hoor.'] },
  Korrewegwijk: { toon: 'bont', regels: ['Hier kom je alles tegen, dat is het mooie.', 'Zes talen op één stoep, en iedereen groet.', 'Koffie? Bij mij thuis staat de pan al op.'] },
  Oosterparkwijk: { toon: 'stads', regels: ['Het park is mijn achtertuin.', 'Hier wordt nog gewoon gepraat.', 'Zondag is het hier een gezellige boel.'] },
  Herewegbuurt: { toon: 'gezellig', regels: ['Een terrasje op de Hereweg, wat wil je nog meer.', 'Hier is elke winkel een verhaal.', 'Weer een nieuwe zaak, ze komen en gaan.'] },
  Europapark: { toon: 'modern', regels: ['Het station is vlakbij, dus ik ben altijd te laat.', 'Alles is hier nieuw, ook de bomen.', 'Mijn buren ken ik nog niet, ze zijn net verhuisd.'] },
  'Het blauwe dorp': { toon: 'dorps', regels: ['Een dorp in de stad, zo noemen we het.', 'Bij ons weet iedereen alles, ook als je het niet vraagt.', 'Moi! Je bent nieuw, hè?'] },
  Zuiderpark: { toon: 'sportief', regels: ['Een rondje in het park, elke ochtend.', 'De eendjes hebben het hier prima naar hun zin.', 'Zuid is best.'] },
  'A-kwartier': { toon: 'gezellig', regels: ['Pak maar een terras, ze zijn er allemaal.', 'Hier hoor je de stad altijd, ook als je slaapt.', 'Gezellig, hè? Te gezellig soms.'] },
  Ebbingekwartier: { toon: 'cultureel', regels: ['Hier staat de kunst op elke hoek.', 'Het museum is zo vlakbij, ik ga nooit.', 'Mooie buurt, rustig tot de zaterdag.'] },
  Noorderplantsoenbuurt: { toon: 'rustig', regels: ['Het plantsoen is het mooiste stukje van de stad.', 'Stil, het is hier stil. Zo moet het.', 'Een bankje in de zon, meer heb ik niet nodig.'] },
  Professorenbuurt: { toon: 'deftig', regels: ['Hier wonen de mensen met de dikste boeken.', 'Mijn buurman weet alles, dat is vermoeiend.', 'Een geleerde straat, maar de bestrating ligt scheef.'] },
  Stationsgebied: { toon: 'gehaast', regels: ['Ik ben al te laat, sorry!', 'Hier komt iedereen aan en niemand blijft.', 'Welke kant op, het perron of de stad?'] },
  Westerhaven: { toon: 'gezellig', regels: ['Het water, de bomen, ik zou nergens anders willen wonen.', 'De Westerhaven is het hart van de gezelligheid.', 'Hier fiets je met je boodschappen over de brug.'] },
  Zeeheldenbuurt: { toon: 'gemoedelijk', regels: ['De straten heten naar helden, ik zit in de keuken.', 'Mijn straat is nogal een stoere.', 'Wij zijn hier nogal van de gewone dingen.'] },
  Grunobuurt: { toon: 'trots', regels: ['Grunn, dat zeg je met een knik.', 'Wij zijn hier van het oude Grunn.', 'Niks mis met een ouderwets buurtfeest.'] },
  Damsterdiep: { toon: 'rustig', regels: ['Aan het water is het altijd goed.', 'De boten varen, wij zwaaien.', 'Rustig aan, zeggen wij hier.'] },
  'De Hoogte': { toon: 'nuchter', regels: ['Hoog wonen is hier een mening.', 'Wij zien de stad van boven.', 'Het is hier nooit te druk, dat vind ik prima.'] },
  Hoendiep: { toon: 'dorps', regels: ['Langs het diep is het een prachtig wandelstuk.', 'Moi, ken ik jou?', 'Een rondje diep, dat is mijn ochtend.'] },
  Reitdiepswaard: { toon: 'nieuw', regels: ['Alles is hier net gebouwd, we wennen nog.', 'Het water is dichtbij, de winkel iets minder.', 'Een nieuwe wijk, maar wel gezellig.'] },
};

export const WIJKKANS = 0.35;   // hoe vaak een groet in een wijk met een stem de stem van die wijk is

export const wijkHeeftStem = (naam) => !!STEMMEN[naam];
export const wijkToon = (naam) => (STEMMEN[naam] ? STEMMEN[naam].toon : null);

// De regel die een passant in deze wijk zegt, of '' (geen stem, of de worp zegt nee). roll en roll2: twee worpen 0..1.
export function wijkRegel(naam, roll = 0, roll2 = 0) {
  const s = STEMMEN[naam];
  if (!s || !(roll < WIJKKANS)) return '';
  return s.regels[Math.min(s.regels.length - 1, Math.floor((Number.isFinite(roll2) ? Math.max(0, roll2) : 0) * s.regels.length))];
}

// Alle namen met een stem (voor de test en de controle tegen de kaart).
export const wijkNamen = () => Object.keys(STEMMEN);

// Samen spelen: wat werkt al samen? Eén register `samenStatus` per onderdeel (missie of verhaalstap, bijbaan, activiteit, minigame, voertuig),
// met de status 'werkt' | 'deels' | 'nee'. Zodra er twee of meer spelers in de sessie zijn, grijst de kaart een 'nee'-onderdeel uit, krijgt een
// 'deels'-onderdeel een kleine markering en waarschuwt het spel vóór de start (de speler blijft vrij om toch te beginnen).
// Met één speler (eenspeler, of een sessie van één) doet niets hiervan iets.
// Puur: alleen spelersregister.js (zelf zonder imports), geen DOM, geen three.js, zodat missions.js en mapview.js het zonder cirkel kunnen laden. De gegevens staan hier als data;
// scripts/coopstatus_test.mjs controleert dat elke bekende bijbaan, activiteit, minigame en wedstrijd een status heeft en dat 'werkt'
// overeenkomt met wat in coopgast.js (GAST_ACTIVITEITEN), coopbijbaan.js (BIJBAAN_REGELS) en registreerWedstrijd staat (docs/COOP-GAST.md).

import { meerdereSpelers } from './spelersregister.js';
export { meerdereSpelers };

export const WERKT = 'werkt', DEELS = 'deels', NEE = 'nee';
export const STATUSSEN = [WERKT, DEELS, NEE];

// De meldingen (meldingenbudget: 14 woorden). Sinds #684 noemt een 'nee' ook wat wél kan, in plaats
// van alleen "dit werkt niet": een gast die alleen "kan niet" leest, weet niet wat hij zelf kan doen.
export const SAMEN_TEKST = {
  [NEE]: 'Dit kan alleen in je eigen spel; samen kan hengelen, boeren en de beiaard.',
  [DEELS]: 'Dit werkt nog maar deels samen.',
};
// Vóór de start: de speler mag toch doorgaan
export const START_TEKST = {
  [NEE]: 'Dit kan alleen in je eigen spel; samen kan hengelen, boeren of pannenkoeken bakken.',
  [DEELS]: 'Dit werkt nog maar deels samen. Je kunt het toch proberen.',
};

// De stappen van een missie (missions.js, stage.kind). Wat alleen bij wie het spel opende staat (rekwisieten, voertuigen, kluis) is 'deels';
// de stap train (de overweg blokkeren voor de trein met de Escapade) werkt sinds 13-12: elke meespeler kan de trein laten stoppen (crossingblock.js). Vliegen (plane, airgates, landplane, heli) en de duif werken sinds #525: een gast
// bestuurt een vrij toestel zelf of stuurt de duif mee (zie VOERTUIG en docs/COOP-GAST.md).
// choice staat op 'werkt' sinds #525 en is sinds #686 een keuze van de groep: een gast leest de vraag en de
// opties mee (coopscene.js, "Jullie kiezen samen"), zijn cijfertoets gaat als 'paneel'-bericht naar de
// gastheer en telt daar als stem (coopgast.js paneelIndrukken). De host telt de stemmen (coopgroep.js
// stemKeuze): de meerderheid wint, gelijkspel beslist de stem van de opener, en wie niet antwoordt telt
// niet mee. De host beslist dus niet alleen; hij telt alleen.
// timing staat op 'werkt' sinds #525: de gast ziet de balk en drukt mee, en zijn druk gaat met de ronde en de
// naaldstand mee die hij zag (paneelEvent). De gastheer beoordeelt hem op die stand (stagetiming.js updateTiming,
// neemTimingDruk), dus netwerklatentie maakt van een goede druk geen mis meer; een druk uit een ronde die al voorbij
// is valt weg en kan de opdracht dus niet meer laten mislukken (failAt).
const STAP = {
  goto: WERKT, hold: WERKT, board: WERKT, escape: WERKT, chase: WERKT, scene: WERKT,
  choice: WERKT, timing: WERKT,
  rit: WERKT, fuse: WERKT, blast: DEELS, plan: WERKT, lock: WERKT, pickpocket: WERKT,
  laser: WERKT, crack: WERKT, getaway: WERKT, shot: WERKT, vault: WERKT,
  // De museumrollen (fuse, lock, pickpocket, laser, crack) staan op 'werkt' sinds #525: elke meespeler
  // krijgt een eigen rol (heistrollen.js rolVerdeling) en de rolhouder doet de stap; plan en shot zijn
  // scènes die de groep samen ziet (coopcut), getaway is een checkpoint dat de groep leest.
  // boatchase staat op 'werkt' sinds #525: de dichtstbijzijnde meespeler bepaalt de afstand en elke boot
  // van de groep telt langszij (teamActor, groepsActeurs), dus een gast kan het skûtsje ook inhalen.
  boatchase: WERKT,
  // convoy staat op 'werkt' sinds #525: de motor volgt de meespeler die in de missieauto zit (teamActor),
  // dus een gast kan de colonne leiden en de teller telt zijn afstand.
  convoy: WERKT,
  // garage staat op 'werkt' sinds #525: de motor kiest uit de groep de meespeler met een stilstaande auto
  // in de bay (garages.js garageInside met een actor), dus een gast kan de politie ook afschudden.
  garage: WERKT,
  // bake staat op 'werkt' sinds #525: een gast bij het fornuis of de kraam telt mee (doelStand), ziet de
  // ingrediënten en de voortgang van de bakronde en zijn toets 1-6 gaat als de zijne naar de gastheer.
  bake: WERKT,
  train: WERKT, plane: WERKT, airgates: WERKT, landplane: WERKT, heli: WERKT, pigeon: WERKT,
};
// Een missie zonder stappen (missions.js, def.type): de soort zelf telt
// checkpoint staat op 'werkt' sinds #525: de motor leest de groep, dus elke meespeler haalt zelf de
// controlepunten (op zijn eigen fiets) en wie als eerste de finish haalt, telt voor de groep — net
// als bij de stappen goto en hold. deliver staat op 'werkt' sinds #525: de motor leest teamActor en een gast mag de
// opdrachtauto nu besturen; fatbike staat op 'werkt' sinds #525 (elke fiets kiest de dichtstbijzijnde
// meespeler te voet en elke meespeler houdt zijn eigen gezondheid), boat 'nee'.
const MISSIE_SOORT = { checkpoint: WERKT, deliver: WERKT, fatbike: WERKT, stunt: DEELS, boat: DEELS }; // #1565: de rondvaart: een meespeler in de boot is de schipper (rondvaartchase.js), de toeristenshow draait bij de host

// Bijbanen (sidejobs.js, job.id): taxi, bezorger, krantenwijk en vracht (coopbijbaan.js) zijn samen te doen.
// Kwaliteitsronde 0.70: de buscoöp (buscoop.js, coopbus.js: hulpje met deuren en kaartjes, loon per halte) hangt aan de streekbus
// (lijn), niet aan stadsbus lijn 3 (bus). Sinds S4b (#1481) werken beide: Meedoen?, het doel op de kaart van de gast en het rondeloon
// voor wie J zei en aan boord zat. Alleen wie het spel opende start de dienst. Sinds G17 heeft lijn 3 ook een taak voor de gast (hulpje:
// bij een halte met E de reizigers instappen helpen, sidejob_bus.js helperActie); de streekbus had die al (deuren en kaartjes).
const BIJBAAN = {
  taxi: WERKT, bezorger: WERKT, krantenwijk: WERKT, vracht: WERKT, bus: WERKT, lijn: WERKT, // S4b (#1481): Meedoen?, doel op de kaart en loon voor wie J zei; G17: het hulpje van lijn 3 helpt bij de halte instappen
  // #683: drie herhaalbare banen met een helper-rol (passagier op de boot, tweede jurylid in de rechtbank).
  rondvaart: WERKT, veerdienst: WERKT, rechtbank: WERKT,
  // #683: de vijf banen uit het groeipad, elk met een eigen E-hulp (mede-optreder, tweede balie, handhaver, bemanning, helper).
  cabaret: WERKT, loket: WERKT, snackoverlast: WERKT, tjalke: WERKT, bietenoogst: WERKT,
  // het bijbanenpakket van 22-11: drie banen te voet met een E-hulp; de vismarktkoerier (fiets) doet ieder in het eigen spel
  studentenfeest: WERKT, marktkraam: WERKT, toeristengids: WERKT, vismarktkoerier: WERKT, // S4b: een tweede koerier
  snackwagen: WERKT, // G42: tweede frituurder bij het luik (coopbijbaan.js)
  nachtbezorger: WERKT, // G42: de nachtdienst van de bezorger, zelfde tweede-bezorgerrol (coopbijbaan.js)
  hooien: WERKT, melken: WERKT, fruitplukken: WERKT, // bijbanen op het land: hooivorkhulp, tweede melker, tweede plukker (coopbijbaan.js)
  boerderij: WERKT, // loonwerk op de akker van wie het spel opende: per strook betaald, groepsbonus voor wie meewerkt (S2, #1476)
  // S4 (#1481): de zes ritten uit sidejob_bijbaan.js hebben één gedeelde E-hulp (bijbaanregels.js helperActie) en een eigen rol.
  balenrit: WERKT, melkrit: WERKT, schoolrit: WERKT, berging: WERKT, taxinacht: WERKT, fietssoep: WERKT,
  binnenvaart: WERKT, // #1376: De Drie Zusters; een gast is bemanning (dekhulp aan de kade, gids onder het varen)
  rondvaarttour: WERKT, // #819: de ontspannen tour is een passagiersrol; de fooi wordt gedeeld
  // G11 (#1460): een tweede BOA leest mee (E bij de overtreder), een tweede handhaver kalmeert een boze fietseigenaar (E); elk met een fooi
  boa: WERKT, fietsdepot: WERKT,
  // G17 (#1460): de paneelbanen met een helper bij de post (tweede strandwacht, tweede kassa, tweede brugwachter), elk met een fooi
  strandpost: WERKT, kermisdraai: WERKT, brugdienst: WERKT,
  // G11 (#1460): de stadsritten uit stadmissies.js met een stophulp (tweede ploeglid, camerahulp, sjouwer, geluidsman, luisteraar) en de rave (tweede geluidsman)
  herstelploeg: WERKT, oogtv: WERKT, vandermeden: WERKT, schouwburg: WERKT, bernardrit: WERKT, telefoonrave: WERKT,
  // S4b (#1481): elk met een eigen rol voor een gast (tweede sjouwer, bijrijder die meelaadt, rondleider, uitkijk en bootsman, collega bij de bezoeker)
  verhuizing: WERKT, suikerbieten: WERKT, museumbus: WERKT, zeeschipwad: WERKT, zeeschipeems: WERKT,
  studiestaat: WERKT, vigilantia: WERKT, promotie: WERKT, kamerkoning: WERKT, wolkenhal: WERKT, helix: WERKT, niemeyer: WERKT, bernard: WERKT, energielabel: WERKT,
};

// Activiteiten (activities.js, LIST): coöp-wedstrijden (registreerWedstrijd) en de lokale activiteiten van een gast (GAST_ACTIVITEITEN)
const ACTIVITEIT = {
  discgolf: WERKT, pitchputt: WERKT, penalty: WERKT, voetbal: WERKT, kartbaan: WERKT, klimtoren: WERKT, hengelen: WERKT, pannenkoek: WERKT, carillon: WERKT, boeren: WERKT, regatta: WERKT, bruggenrace: WERKT, ringrace: WERKT,
  dijkrace: WERKT, // de straatrace van M14 (De dijk): iedereen dezelfde auto, één gezamenlijke start (#443)
  vluchtdienst: WERKT, // #1568: elke speler doet zijn eigen vlucht in een eigen toestel; wie het spel opende rekent per speler, uitslag en beloning in de eigen save
  vaardienst: DEELS, // #1568: een gast vaart zijn eigen kadedienst in een vrije rondvaartboot bij de haven (G); alleen de klaarliggende dienstboot verschijnt nog bij de speler zelf
  safehuis: DEELS, thuis: DEELS, geheimen: DEELS, wandeling: DEELS, snackketen: DEELS, evenementen: DEELS,
  pvparena: WERKT, // #454: de gastenkant is er (eigen bord uit de meldingen, eigen respawn, zelf starten met E, beloning per team; docs/COOP-GAST.md)
  voetbaltraining: WERKT, // de trainingsoefening (#1109) is lokaal per speler; een gast doet dezelfde oefening in zijn eigen spel (GAST_ACTIVITEITEN)
  telefoon: WERKT, // S3 (#1474): telefoon, meldingen en Kiekdoar lopen lokaal in de gastlus (#1473); S15: de nieuwsticker ook (updateNieuws, eigen rij per speler)
  // F3q (#1460): de radio. Zenderkaart en wissel zijn lokaal; in een gedeeld voertuig kiest de bestuurder en gaat zijn keuze 1,6 s na de
  // laatste tik over het net (radiogroup.js), de meerijder hoort die zender en ziet de kaart met "de bestuurder kiest" (zijn N wisselt niet).
  // Aan of uit is per speler; achter het zenderwiel vertraagt de wereld niet in een sessie.
  radio: WERKT, // F4o: de touch-radio volgt dezelfde regel (lokaal; in een gedeeld voertuig kiest de bestuurder, de passagier volgt)
  wrakduik: WERKT, // G17 (#1460): iedereen lokaal: een gast duikt op zijn eigen scherm (coopgastlokaal.js), de vondst gaat in zijn eigen album
  // G17 (#1460): blijft nee met reden (COOP-GAST, Open activiteiten): een rit met een eigen voertuig per speler vraagt dat een gast zelf
  // een voertuig bestuurt met eigen physics; dat kan hij nog niet (hij draait updateGameplay niet). Doel: een wedstrijd via multiplayerwedstrijd.js.
  hogelandrit: WERKT, // #1568: elke speler rijdt zijn eigen rit in zijn eigen auto; de gastheer houdt de klok per speler, record en prijs in de eigen save
  carbid: WERKT, // G4 (10-12): iedereen lokaal (GAST_ACTIVITEITEN): een gast schiet op zijn eigen scherm, met zijn eigen prijs; de klok springt niet
  // G17 (#1460): drift en waterski werken sinds #1568 (drift per speler in een eigen auto, driftzone.js; waterski een eigen run op het eigen scherm, GAST_ACTIVITEITEN, lichaam lokaal);
  // de kermis (botsauto's) werkt sinds #1581: een live wedstrijd (botsautowedstrijd.js), iedereen start hem zelf, met een eigen auto en eigen punten en prijs per speler.
  kermis: WERKT, drift: WERKT, skatepark: WERKT, waterski: WERKT,
  // G11 (11-12): iedereen lokaal (GAST_ACTIVITEITEN, LICHAAM_LOKAAL): zwemmen en het reuzenrad op je eigen scherm, je eigen records en je eigen €2
  zwembad: WERKT, hoogvlieger: WERKT,
  // G11: de lessen vliegen een eigen toestel (Vehicle) in de wereld van wie het spel opende; een gast heeft geen eigen vlieg-physics (hij draait
  // updateGameplay niet). Blijft passagier (TOELICHTING); het doel 'een eigen toestel per speler' staat in COOP-GAST.
  vliegschool: WERKT, // #1568: elke speler volgt de lessen: een gast kiest in zijn eigen menu, de gastheer zet een eigen lesvliegtuig voor hem neer en rekent per speler (vliegschool.js gastSessies); medaille, record en geld zijn van de gast
};

// Minigames (cooproles.js, registerCoop('minigame')) en wat verder een eigen plek op de kaart heeft (de heli, de duif)
const MINIGAME = {
  padel: WERKT, kartrace: WERKT,
  // G17 (#1460): de duels van Jelle (fierljep, koe, skûtsje) werken sinds golf2 p22b (#1583, #1585): de hub van postgame.js draait bij elke speler zelf,
  // met een eigen voertuig en physics op zijn eigen scherm (coopduel.js); de anderen zien hem bezig (coopbezig.js). De heli werkt sinds #1586 (heliringwedstrijd.js).
  racers: WERKT, pg_bruggenrace: WERKT, carbid: WERKT, kermis: WERKT, pg_fierljep: WERKT, pg_foodtruck: DEELS, pg_koe: WERKT, pg_skutsje: WERKT, // #675: de Fjord is lokaal (eigen wagen/omzet)
  heli: WERKT,
  // duif: de duifmodus is van wie hem start; een gast bestuurt de duif mee (as, spatie, shift, #525, pigeonmode.js), kijken, stoppen en de
  // camera blijven bij de eigenaar. Dat is deels, geen nee (de pigeon-stap van een missie werkt; G2, #1460).
  duif: DEELS,
};

// Voertuigen en loopbanen (cooproles.js, registerCoop('voertuig')): wat een meespeler als bestuurder of bijrijder nog niet kan
const VOERTUIG = {
  // besluit 11 (13-12): politie werkt: elke speler bestuurt ook een politieauto, bus of ambulance (vehicleregister.js; coopvoertuig_status_test)
  auto: WERKT, bakkie: WERKT, bus: WERKT, vrachtwagen: WERKT, politie: WERKT, taxi: WERKT, motor: WERKT, scooter: WERKT, boot: WERKT, fiets: WERKT, step: WERKT, skutsje: WERKT,
  // trekker: een gast bestuurt de machines van de boerderij van wie het spel opende op diens akker; koppelen, hef en aftakas gaan
  // vanzelf en hij krijgt het loonwerkdeel (boerderijwereld.js autoBediening, #415 stap 3). Sinds S2 (#1476) laadt, lost, tankt en koppelt
  // een gast ook met E, ziet iedereen werktuigen en aanhangers (EXTRA-tags 14 en 15) en loopt het werk per perceel: werkt.
  // Medeboer bij de kudde werkt ook: E (voeren, melken) voor iedereen, de ervaring naar wie de klus deed, de bonus naar de boer.
  // heli: een vrije helikopter of een vliegtuig bestuurt een gast sinds #525 zelf (vehicleregister.js bestuur 'gast').
  trekker: WERKT, trein: DEELS, heli: WERKT,
  // G19 (#1460): de ballon. Een gast stapt in als passagier in de mand van wie het spel opende (multiplayerballon.js); de brander blijft bij de opener.
  ballon: DEELS,
};

// Alleen beeld, lokaal per speler en zonder netwerkbericht; daarom geen status hier (wel een regel in docs/COOP-GAST.md):
// het begin van cutscenes en het voorbereiden van de volgende scène (F4b), de overgang naar een binnenset en meldingen tijdens een
// scène (F4c: de set hoort bij de missie van wie het spel opende, een gast bouwt geen stapsets) en het opwarmen van shaders (F4g).
export const REGISTER = {
  stap: STAP, missie: MISSIE_SOORT, bijbaan: BIJBAAN, activiteit: ACTIVITEIT, minigame: MINIGAME, voertuig: VOERTUIG,
};

// Een toelichting bij een onderdeel waar de status strenger is dan het meerijden (#492): de lessen van de vliegschool
// zijn voor wie het spel opende, maar in het lesvliegtuig of de leshelikopter mag een gast als passagier mee.
// De sleutel is `soort/id`; zonder toelichting blijft het bij de gewone tekst.
export const TOELICHTING = {
  'activiteit/vaardienst': 'Elke speler kan de Kadedienst varen in een rondvaartboot bij de haven (G); de klaarliggende dienstboot verschijnt alleen bij wie het spel opende.',
  'voertuig/politie': 'Een politieauto, bus of ambulance bestuurt elke speler, ook een dienstwagen die niemand bestuurt; een voertuig dat het verkeer of de politie-AI bestuurt blijft bezet.',
  'voertuig/trein': 'Iedereen kan bij de kaartautomaat een eigen dienst als machinist starten; in de trein van een ander rijd je als passagier mee, zelf besturen niet.',
  'voertuig/ballon': 'Als passagier mee in de mand van de ander; de brander bedient wie het spel opende.',
  'bijbaan/bus': 'Wie het spel opende start de dienst; zeg J, stap in en help bij een halte met {E} de reizigers instappen.',
  'bijbaan/lijn': 'Wie het spel opende start de dienst; zeg J en stap in voordat de bus vertrekt, dan help je met de deuren en de kaartjes.',
  'voertuig/trekker': 'Samen op de akker van wie het spel opende: rijden, laden, lossen en tanken; je eigen hoeve heb je in je eigen spel.',
};
export const toelichtingVan = (soort, id) => (typeof id === 'string' && TOELICHTING[soort + '/' + id]) || null;

// #683: de "deels"-activiteiten krijgen een bewuste keuze in plaats van een vaag "deels". Vandaag is elke
// keuze bewust host-only (met de reden erbij) en staat erbij wat een volgende stap zou zijn: een gast doet
// het lokaal op zijn eigen scherm, of het wordt een gedeelde wedstrijd. Zo liegt "deels" niet en weet de
// volgende sessie wat er nog moet gebeuren.
export const DEELS_ROUTES = ['lokaal', 'wedstrijd', 'host-only'];
export const DEELS_KEUZE = {
  vaardienst: { route: 'lokaal', rol: 'eigen dienst', reden: 'Iedere speler vaart zijn eigen dienst in een rondvaartboot bij de haven; alleen de klaarliggende dienstboot verschijnt bij de speler van wie het spel opende.', kandidaat: 'lokaal', nodig: 'Een eigen dienst per speler met een eigen boot en bord, zoals hengelen.' },
  // #1561: de deur is voor elke speler: kopen met je eigen geld, kleren, slapen en onderduiken (via de stemming van de groep) op je eigen scherm,
  // met je eigen sleutel uit je eigen profiel. De kamer erachter en de garage blijven voor een gast uit: voertuigen laten brengen zet ze in de wereld van een ander.
  safehuis: { route: 'lokaal', rol: 'eigen sleutel', reden: 'De deur van een veilig huis gebruikt iedereen op het eigen scherm met de eigen sleutel: kopen, kleren, slapen en onderduiken (de klok na akkoord van de groep). De kamer erachter loopt een gast op zijn eigen scherm en de garage laat zijn eigen voertuigen bij hem neerzetten (bezorg-route). Op bezoek bij het huis van een medespeler kan als die bezoek toestaat (E bij zijn deur; zijn bed, kast en garage blijven van hem).', kandidaat: 'lokaal', nodig: 'Niets meer: kamer, garage en bezoek werken per speler (coophuizen.js)' },
  // G17 (#1460): thuis (home.js, de flat in Paddepoel) had geen regel. Je flat en je startplek binnen zijn van je eigen spel; in een sessie staat
  // een gast buiten naast wie het spel opende en komt hij niet in diens flat (home.js coopVrij).
  thuis: { route: 'lokaal', rol: 'eigen huis', reden: 'Je flat en je startplek binnen zijn van je eigen spel; in een sessie start je buiten naast wie het spel opende en de flat van de ander is van hem.', kandidaat: 'lokaal', nodig: 'Op bezoek in de flat van een medespeler.' },
  geheimen: { route: 'host-only', rol: 'vinder', reden: 'De vondsten en geheimen zijn voorwerpen in de wereld van wie het spel opende.', kandidaat: 'lokaal', nodig: 'Eigen vondsten per speler laten tellen, zonder de wereldstaat te delen.' },
  wandeling: { route: 'host-only', rol: 'wandelaar', reden: 'De wandeling zet je lichaam en de camera in de wereld van wie het spel opende.', kandidaat: 'lokaal', nodig: 'Een eigen wandeling op het eigen scherm, zoals hengelen.' },
  snackketen: { route: 'host-only', rol: 'klant', reden: 'De snackketen draait op de voorraad en de keten van wie het spel opende.', kandidaat: 'lokaal', nodig: 'Een eigen ketenstand per speler in de eigen opslag.' },
  evenementen: { route: 'host-only', rol: 'bezoeker', reden: 'De evenementen hangen aan de kalender en de wereld van wie het spel opende.', kandidaat: 'lokaal', nodig: 'Per speler bijhouden welke evenementen hij meemaakte.' },
  // #675: de snackwagen is van de speler, niet van de wereld. Een gast opent zijn eigen wagen in
  // zijn eigen spel; de dagomzet en de upgrades horen bij zijn eigen save, dus er is geen gedeelde pot.
  fjord: { route: 'lokaal', rol: 'eigen wagen', reden: 'De snackwagen en zijn dagomzet zijn van jouw eigen opgeslagen spel; een gast opent zijn eigen wagen in zijn eigen spel.', kandidaat: 'lokaal', nodig: 'Een eigen Fjord per speler in de eigen opslag.' },
};
export const deelsKeuzeVan = (id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(DEELS_KEUZE, id) ? DEELS_KEUZE[id] : null);

// #683: het groeipad voor de herhaalbare inhoud. Deze banen zijn nog host-only (geen regel in BIJBAAN_REGELS);
// per baan staan de helper-rol die we willen en de haak die in de baan zelf nog moet komen. Zo is de keuze
// vastgelegd zonder te doen alsof het al samen werkt. Rondvaart, veerdienst en rechtbank zijn inmiddels
// gebouwd en staan in BIJBAAN_REGELS; wat hier staat is het restant.
// #683: het groeipad voor de herhaalbare inhoud is leeg: alle acht banen die erin stonden zijn gebouwd en
// hebben een regel in BIJBAAN_REGELS. De lijst blijft bestaan zodat een volgende baan er weer in kan.
export const BIJBAAN_GROEIPAD = [];

// De status van één onderdeel, of null als het onderdeel onbekend is (dan waarschuwt niets).
// Uitzondering: een bijbaan die hier niet staat blijft bij wie het spel opende (docs/COOP-GAST.md), dus 'nee'; dat zijn er veel (paneel-, stad- en keuzebanen).
export function samenStatus(soort, id) {
  const t = REGISTER[soort];
  if (t && typeof id === 'string' && Object.prototype.hasOwnProperty.call(t, id)) return t[id];
  return soort === 'bijbaan' && typeof id === 'string' && id ? NEE : null;
}

// De positieve kant (#684): wat samen wél kan, uit hetzelfde register. De volledige lijst staat in de
// wachtkamer en op het Samen-scherm; een kortere regel past in een melding of een kaart. Alleen wat
// 'werkt' is komt erin, zodat de lijst niet kan liegen over een onderdeel dat nog niet samen werkt.
const SAMEN_KAN = [
  ['bijbaan', 'taxi', 'taxi'], ['bijbaan', 'bezorger', 'bezorgen'], ['bijbaan', 'krantenwijk', 'de krantenwijk'],
  ['bijbaan', 'vracht', 'vracht'],
  // #683: de drie banen met een passagiers- of juryrol, en de vijf met een eigen E-hulp
  ['bijbaan', 'rondvaart', 'de rondvaart'], ['bijbaan', 'rondvaarttour', 'de ontspannen rondvaart'], ['bijbaan', 'veerdienst', 'de veerdienst'], ['bijbaan', 'binnenvaart', 'het binnenvaartschip'], ['bijbaan', 'rechtbank', 'de rechtbank'],
  ['bijbaan', 'cabaret', 'het cabaret'], ['bijbaan', 'loket', 'het loket'], ['bijbaan', 'snackoverlast', 'de snackoverlast'],
  ['bijbaan', 'tjalke', 'de tjalke'], ['bijbaan', 'bietenoogst', 'de bietenoogst'],
  ['bijbaan', 'studentenfeest', 'het studentenfeest'], ['bijbaan', 'marktkraam', 'de boerenmarktkraam'], ['bijbaan', 'toeristengids', 'de toeristengids'],
  ['activiteit', 'hengelen', 'hengelen'], ['activiteit', 'pannenkoek', 'pannenkoeken bakken'],
  ['activiteit', 'carillon', 'de beiaard'], ['activiteit', 'boeren', 'boeren'], ['activiteit', 'zwembad', 'zwemmen'], ['activiteit', 'hoogvlieger', 'het reuzenrad'],
  ['minigame', 'pg_fierljep', 'fierljeppen'], ['minigame', 'pg_koe', 'de koe-uitdaging'], ['minigame', 'pg_skutsje', 'de skûtsje-sprint'],
  ['minigame', 'padel', 'padel'], ['activiteit', 'kartbaan', 'karten'], ['activiteit', 'pitchputt', 'golf'],
  ['activiteit', 'discgolf', 'discgolf'], ['activiteit', 'klimtoren', 'klimmen'],
  ['activiteit', 'skatepark', 'skaten'], ['activiteit', 'penalty', 'penalty’s schieten'], ['activiteit', 'voetbal', 'voetballen'], ['activiteit', 'ringrace', 'de ringrace'],
];
export const samenKan = () => SAMEN_KAN.filter(([soort, id]) => samenStatus(soort, id) === WERKT).map(([, , label]) => label);
export const SAMEN_KAN_REGEL = 'Samen kan nu: ' + samenKan().join(', ') + '.';
// Voor een kaart of een korte tip: de vier dingen die een gast het makkelijkst zelf doet (#429, #434).
export const SAMEN_KAN_KORT = 'Samen kan ook: hengelen, boeren, pannenkoeken bakken en de beiaard.';
export const SAMEN_KAN_TITEL = 'Wat kan samen';

// De "eigen plan"-kaart (#684): als de opener iets doet dat alleen de opener kan, hoeft de gast niet
// werkloos toe te kijken. Naam en waar, zodat hij weet waar hij moet zijn; de kaart zelf staat in
// samenplan.js (hudcards).
export const EIGEN_PLAN_TITEL = 'Doe intussen je eigen ding';
export const EIGEN_PLAN = [
  ['hengelen', 'aan elk water met {I}'],
  ['pannenkoeken bakken', 'op het pannenkoekenschip'],
  ['de beiaard', 'bij de Martinitoren'],
  ['boeren', 'op je eigen akker bij Hoogkerk'],
  ['carbid schieten', 'op het erf van boer Roelf'],   // G4 (10-12)
];
export const EIGEN_PLAN_TEKST = 'Doe intussen je eigen ding: ' + EIGEN_PLAN.map(([naam, waar]) => `${naam} ${waar}`).join(', ') + '.';

const SLECHTST = { [WERKT]: 0, [DEELS]: 1, [NEE]: 2 };
export function slechtste(lijst) {
  let best = null;
  for (const s of lijst) if (s && (best === null || SLECHTST[s] > SLECHTST[best])) best = s;
  return best;
}

// Een missie: de slechtste status van zijn stappen. Een stap die we niet kennen telt als 'deels' (alleen-host rekwisieten zijn de regel).
export function missieStatus(def) {
  if (!def) return null;
  const stappen = Array.isArray(def.stages) ? def.stages : null;
  if (stappen && stappen.length) return slechtste(stappen.map((s) => (s && STAP[s.kind]) || DEELS));
  return MISSIE_SOORT[def.type] || (def.type === 'stages' ? WERKT : DEELS);
}

// De uitkomst voor de kaart en de start: { status, tekst, start } voor 'deels' en 'nee' bij twee of meer spelers; anders null.
// status mag ook al bekend zijn (missieStatus); toelichting is de extra regel uit TOELICHTING (of null).
export function samenWaarschuwing(world, soort, id, status = undefined) {
  const s = status === undefined ? samenStatus(soort, id) : status;
  if (!s || s === WERKT || !meerdereSpelers(world)) return null;
  const extra = toelichtingVan(soort, id);
  const tekst = extra ? `${SAMEN_TEKST[s]} ${extra}` : SAMEN_TEKST[s];
  const start = extra ? `${START_TEKST[s]} ${extra}` : START_TEKST[s];
  return { status: s, tekst, start, grijs: s === NEE, deels: s === DEELS, toelichting: extra };
}

// De waarschuwing vóór de start: één melding per start, zonder de speler te blokkeren. Geeft de waarschuwing terug (of null).
export function waarschuwVoorStart(world, soort, id, status = undefined) {
  const w = samenWaarschuwing(world, soort, id, status);
  if (w && world && typeof world.addMessage === 'function') world.addMessage(w.start, 4);
  return w;
}










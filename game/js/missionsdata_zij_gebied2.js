// Twee bogen van zes zijverhalen (#1383 stad Groningen, #1384 Westerkwartier en Gorecht; sjabloon docs/ZIJVERHAAL-SJABLOON.md, #1621).
// Elke zijmissie is een klein verhaal van twee tot vier minuten met een verzonnen bijfiguur op een echte plek. De omkering, het hart, het
// ding en het bericht staan in zijdingen_gebied2.js; de bijfiguren hebben een dossier in characterdossiers_gebied2.js.
//
// De boog van de stad, "het grootste dorp van het noorden": zes Stadjers die groot doen en klein blijken te zorgen (Vismarkt, Noorderhaven,
// Euroborg, Prinsentuin, het Blauwe Dorp, Grote Markt). De boog van het Westerkwartier en het Gorecht, "groen, rustig, vol gekheid": zes
// dorpse gekheden met iemand eronder om wie het eigenlijk gaat (Aduard, Zuidhorn, Marum, Noordlaren, Glimmen, Kardinge). Elke zijmissie
// staat op zichzelf: de intro stelt de bijfiguur voor, er is geen volgorde nodig (een poort, geen muur; bijbel 28-11 deel 3, 1.1). De boog
// zit in de berichten en in de verzameling, niet in een slot.
//
// Data-only zoals missionsdata_zij2.js (zelfde helpers, zelfde stapsoorten goto, choice en timing), alles tekst zonder stem (besluit 16 in
// docs/CANON-BESLUITEN-13-12.md). Verzonnen mensen en bedrijven, echte plekken, altijd zomer, satire zonder leed (ook geen dier).
// Een foute keuze is een grap en kost niets; een timing kan niet falen. Tests: scripts/missionsdata_zij_gebied2_test.mjs.
//
// Samen spelen: zoals elke zijmissie (missionsdata_zij2.js) is hij van de wereld, dus van wie het spel opende. Een gast doet mee door erbij
// te zijn (goto telt als 'werkt', de keuze is een groepsstem, de timingtoets van een gast gaat naar de gastheer). De beloning en het ding gaan
// via succeed() naar iedereen die meedeed, elk in zijn eigen save; een gast die alleen kijkt krijgt niets. Valt iemand weg of sluit hij later
// aan, dan verandert dat niets aan wat een speler al kreeg. Groepen kunnen elk hun eigen zijverhaal doen: niets hier hoort bij één speler.
import { zij, keuze, rondes, startVan } from './missionsdata_zij2.js';

// De defs die missions.js achter ZIJ2_DEFS toevoegt, in deze volgorde (missionicons.js en zijdingen.js volgen hem).
// Alleen achteraan toevoegen: de index van een zijmissie staat in de save.
export const ZIJ_GEBIED2_STAD = ['stkaasweger', 'stwoonboot', 'stspandoek', 'stzonnewijzer', 'stlampionnen', 'strondleiding'];
export const ZIJ_GEBIED2_WK = ['wkkloostertuin', 'wktoerclub', 'wkmolen', 'wkstilleles', 'wkcourgette', 'wkvlieger'];
export const ZIJ_GEBIED2_DEFS = [...ZIJ_GEBIED2_STAD, ...ZIJ_GEBIED2_WK];

// Echte plekken (breedte, lengte), met snap 'walk' naar de dichtstbijzijnde bereikbare grond (missiontarget.js roadSpot).
// De stadsplekken met een landmark van de kaart staan in de defs zelf (Vismarkt, Euroborg, Prinsentuin, Grote Markt).
export const ZIJ_GEBIED2_PLEKKEN = {
  stwoonboot: [53.22135, 6.56090],     // de Noorderhaven, de noordkade met de woonboten
  stlampionnen: [53.22398, 6.58573],   // het Blauwe Dorp, de straat met de blauwe deuren
  wkkloostertuin: [53.25660, 6.45980], // Aduard, bij de abdijkerk
  wktoerclub: [53.24630, 6.40520],     // Zuidhorn, een kruising aan de rand van het dorp
  wkmolen: [53.14400, 6.26400],        // Marum, bij de molen
  wkstilleles: [53.10850, 6.67600],    // Noordlaren, de steiger aan het Zuidlaardermeer
  wkcourgette: [53.14050, 6.63300],    // Glimmen, de volkstuinen
  wkvlieger: [53.24050, 6.60600],      // Kardinge, de heuvel
};

const at = (key, d = [0, 0]) => ({ ll: [ZIJ_GEBIED2_PLEKKEN[key][0] + d[0], ZIJ_GEBIED2_PLEKKEN[key][1] + d[1]], snap: 'walk' });
const lm = (name, off) => ({ landmark: name, off, snap: 'walk' });

export const ZIJ_GEBIED2_BRON = [
  // ---- de stad: het grootste dorp van het noorden ----
  zij({
    mid: 'stkaasweger', label: 'De weegschaal van de kaaskraam', plek: lm('Vismarkt', [-25, -10]),
    intro: ['Op de Vismarkt staat Gerbrich Ploeg al dertig jaar met haar kaaskraam. Vandaag komt de keurmeester van de markt langs, en haar oude weegschaal wijst altijd een ons te veel aan.', 'Doel: ga naar de kraam van Gerbrich, kies hoe je de weegschaal controleert en weeg op het goede moment een stuk kaas voor de keurmeester.'],
    outro: 'De keurmeester knikt, schrijft iets op en koopt een stuk oude kaas. Gerbrich weegt het af en doet er zonder te kijken een plakje bij.',
    timeUp: 'de keurmeester is alvast een kop koffie gaan halen', costRow: ['Gewogen', 'Eén stuk kaas, een ons te ruim'], reward: 130,
    tagRows: { 'kaas-precies': ['De weegschaal', 'Precies op de streep, met een knikje'], 'kaas-ruim': ['De weegschaal', 'Een tikje ruim, zoals altijd'] },
    say: 'De Vismarkt, een kaaskraam en een weegschaal met een eigen mening.',
    stages: [
      { kind: 'goto', target: lm('Vismarkt', [-25, -10]), mode: 'foot', radius: 10, stop: 1, label: 'Ga naar de kaaskraam van Gerbrich op de Vismarkt', say: 'De kraam met de gele kazen, opgestapeld als een toren.' },
      { ...keuze('Gerbrich Ploeg', 'Hoe weet je of een weegschaal eerlijk is?', [['Een pak suiker van een kilo erop', 'Hij wijst een kilo en een ons aan. Gerbrich kijkt de andere kant op.'], ['Twee keer hetzelfde stuk wegen', 'Twee keer hetzelfde gewicht. Eerlijk, maar wel ruim.'], ['Het aan de vaste klanten vragen', 'Ze zeggen allemaal hetzelfde: bij Gerbrich krijg je altijd iets extra.']]), kicker: 'De controle', label: 'Kies hoe je de weegschaal controleert', say: 'Elke manier mag. Het gaat om wat je ziet.' },
      { kind: 'timing', kicker: 'De kaas', help: 'lees af als de wijzer stilhangt', goodAt: 2, tagGood: 'kaas-precies', tagLow: 'kaas-ruim', label: 'Weeg de kaas voor de keurmeester', say: 'Wacht tot de wijzer stilhangt. Dan pas aflezen.', rounds: rondes([['De wijzer slingert.', 'Hij komt tot rust.', 'Hij slingert nog na.'], ['De keurmeester buigt zich voorover.', 'Hij ziet de streep.', 'Hij ziet bijna de streep.'], ['Gerbrich houdt haar adem in.', 'Precies.', 'Een ons te ruim. Natuurlijk.']]) },
    ],
  }),
  zij({
    mid: 'stwoonboot', label: 'Vlaggetjes aan de Noorderhaven', plek: at('stwoonboot'),
    intro: ['Aan de Noorderhaven ligt woonboot De Vlijt van Okko Bronsema. Morgen is de schouw van de woonboten en zijn vlaggenlijn hangt nog in de knoop op het dak.', 'Doel: ga naar de kade, kies de volgorde van de vlaggetjes en hijs de lijn op het goede moment, zodat hij strak over de boot hangt.'],
    outro: 'De lijn hangt strak van de mast tot de kade. Okko zwaait naar de overkant, en achter een raam aan de overkant zwaait iemand terug.',
    timeUp: 'de vlaggetjes hangen nog in de knoop, en Okko noemt dat een kunstwerk', costRow: ['Gehesen', 'Elf vlaggetjes over De Vlijt'], reward: 120,
    tagRows: { 'vlag-strak': ['De vlaggenlijn', 'Strak als een waslijn op maandag'], 'vlag-slap': ['De vlaggenlijn', 'Een beetje slap, maar wel vrolijk'] },
    say: 'De Noorderhaven, een woonboot en een vlaggenlijn in de knoop.',
    stages: [
      { kind: 'goto', target: at('stwoonboot'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar woonboot De Vlijt aan de Noorderhaven', say: 'De boot met de geraniums op het dak. Okko staat ernaast met een bol touw.' },
      { ...keuze('Okko Bronsema', 'Welke volgorde? Daar ligt de jury wakker van.', [['Alle kleuren door elkaar', 'Het lijkt op een verjaardag. Okko vindt dat een goed teken.'], ['Rood, wit en blauw, steeds weer', 'Netjes. Een buurman salueert vanaf de brug.'], ['Van klein naar groot', 'De kleinste vlaggetjes vooraan, de grootste bij de mast. Heel overzichtelijk.']]), kicker: 'De volgorde', label: 'Kies de volgorde van de vlaggetjes', say: 'Er bestaat geen foute volgorde. Wel een vrolijke.' },
      { kind: 'timing', kicker: 'De lijn', help: 'trek als de wind even stil valt', goodAt: 2, tagGood: 'vlag-strak', tagLow: 'vlag-slap', label: 'Hijs de vlaggenlijn tot aan de mast', say: 'Trekken als het waait helpt niet. Wacht op de stilte.', rounds: rondes([['Het eerste stuk gaat omhoog.', 'Het blijft hangen.', 'Het zakt weer een stukje.'], ['Een windvlaag pakt de vlaggetjes.', 'De lijn houdt.', 'Een vlaggetje draait zich om.'], ['De mast is bijna bereikt.', 'Strak.', 'Bijna strak, en heel feestelijk.']]) },
    ],
  }),
  zij({
    mid: 'stspandoek', label: 'Het spandoek bij de Euroborg', plek: lm('Euroborg', [-60, 40]),
    intro: ['Bij de Euroborg wil supporter Menko Haaksma voor de wedstrijd een spandoek ophangen aan het hek van de tribune. Het doek is twaalf meter lang, het hek tien.', 'Doel: ga naar het hek bij de Euroborg, kies hoe het doek moet hangen en knoop het op het goede moment vast voordat de poorten opengaan.'],
    outro: 'Het doek hangt, met één hoek omgevouwen. Menko doet drie stappen achteruit, kijkt lang en zegt dat het precies goed is.',
    timeUp: 'de poorten gaan open en het doek ligt nog opgerold onder de arm van Menko', costRow: ['Opgehangen', 'Eén spandoek, twaalf meter op tien'], reward: 130,
    tagRows: { 'doek-recht': ['Het spandoek', 'Recht, strak en goed te lezen'], 'doek-scheef': ['Het spandoek', 'Een tikje scheef, maar je leest het wel'] },
    say: 'De Euroborg, een hek van tien meter en een spandoek van twaalf.',
    stages: [
      { kind: 'goto', target: lm('Euroborg', [-60, 40]), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar Menko bij het hek van de Euroborg', say: 'Hij staat bij het hek met een rol stof onder zijn arm en een hoofd vol plannen.' },
      { ...keuze('Menko Haaksma', 'Twee meter te lang. Wat doen we?', [['Een hoek omvouwen', 'Dan valt er een woord half weg. Menko zegt dat het een belangrijk woord is.'], ['In een golf ophangen', 'Het doek golft als een vlag. Je moet wel schuin kijken.'], ['De laatste twee meter over het volgende hek', 'Het buurvak leest mee. Ze klappen alvast.']]), kicker: 'Het doek', label: 'Kies hoe het spandoek hangt', say: 'Het moet passen, maar vooral leesbaar zijn.' },
      { kind: 'timing', kicker: 'De knoop', help: 'knoop als Menko het doek strak trekt', goodAt: 2, tagGood: 'doek-recht', tagLow: 'doek-scheef', label: 'Knoop het spandoek vast aan het hek', say: 'Menko trekt, jij knoopt. Op de tel.', rounds: rondes([['De eerste hoek.', 'Vast.', 'Bijna vast.'], ['Het midden waait op.', 'Je houdt het tegen.', 'Het waait toch een beetje.'], ['De laatste knoop.', 'Strak en recht.', 'Strak, en een beetje scheef.']]) },
    ],
  }),
  zij({
    mid: 'stzonnewijzer', label: 'De zonnewijzer van de Prinsentuin', plek: lm('Prinsentuin', [0, 10]),
    intro: ['In de Prinsentuin zorgt Hiltje Feddema als vrijwilliger voor de oude zonnewijzer aan de muur. Bezoekers klagen dat hij een kwartier achterloopt.', 'Doel: ga naar de zonnewijzer, kies waarmee je hem vergelijkt en lees hem af op het moment dat de schaduw precies op twaalf uur valt.'],
    outro: 'De schaduw staat op twaalf. Hiltje kijkt op haar horloge, dat kwart over twaalf zegt, en knikt tevreden naar de muur.',
    timeUp: 'de zon is achter een wolk gekropen en Hiltje noemt het een pauze', costRow: ['Afgelezen', 'Twaalf uur, volgens de muur'], reward: 120,
    tagRows: { 'schaduw-scherp': ['De schaduw', 'Scherp op de twaalf'], 'schaduw-vaag': ['De schaduw', 'Ergens rond de twaalf, zoals de tuin'] },
    say: 'De Prinsentuin, een zonnewijzer en een kwartier dat zoek is.',
    stages: [
      { kind: 'goto', target: lm('Prinsentuin', [0, 10]), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar Hiltje bij de zonnewijzer in de Prinsentuin', say: 'Langs de rozen, naar de muur met de wijzer. Hiltje staat er met een gieter.' },
      { ...keuze('Hiltje Feddema', 'Waarmee vergelijken we hem?', [['Met de klok van de Martinitoren', 'De toren slaat. De muur zegt iets anders. De muur is rustiger.'], ['Met een telefoon', 'De telefoon zegt kwart over. Hiltje zegt dat telefoons haast hebben.'], ['Met de rozen', 'De rozen gaan dicht als het laat wordt. Ze zijn nog open.']]), kicker: 'De vergelijking', label: 'Kies waarmee je de zonnewijzer vergelijkt', say: 'Er is meer dan één soort tijd in een tuin.' },
      { kind: 'timing', kicker: 'De schaduw', help: 'lees af als hij op de streep valt', goodAt: 2, tagGood: 'schaduw-scherp', tagLow: 'schaduw-vaag', label: 'Lees de zonnewijzer af op het goede moment', say: 'Niet knipperen. Een schaduw is geduldig, jij moet het ook zijn.', rounds: rondes([['De schaduw schuift langzaam.', 'Je ziet hem bewegen.', 'Je ziet niks bewegen.'], ['Een wolk drijft voorbij.', 'Je wacht hem uit.', 'Je leest af in de schaduw van de wolk.'], ['De streep van twaalf.', 'Precies erop.', 'Er ergens omheen.']]) },
    ],
  }),
  zij({
    mid: 'stlampionnen', label: 'Het straatfeest in het Blauwe Dorp', plek: at('stlampionnen'),
    intro: ['In het Blauwe Dorp is het straatfeest, en barbecuemeester Tonko Bijlsma weigert de barbecue aan te steken. De buren staan al een uur met een leeg bord.', 'Doel: ga naar de straat, kies hoe je de buren bezighoudt en hang op het goede moment de lampionnen aan, zodat niemand naar huis gaat.'],
    outro: 'Om tien over half tien fietst er iemand de straat in. Tonko steekt de barbecue aan, en de hele straat klapt voor een buurvrouw die niet weet waarom.',
    timeUp: 'de buren zijn gaan zitten en spelen zelf een spelletje', costRow: ['Gevierd', 'Eén straat, een barbecue en veel geduld'], reward: 130,
    tagRows: { 'lampion-mooi': ['De lampionnen', 'Allemaal tegelijk aan, als een sterrenhemel'], 'lampion-scheef': ['De lampionnen', 'Een voor een aan, en één bleef uit'] },
    say: 'Het Blauwe Dorp, een straatfeest en een barbecue die nog moet wachten.',
    stages: [
      { kind: 'goto', target: at('stlampionnen'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar het straatfeest in het Blauwe Dorp', say: 'De straat met de blauwe deuren en een lange tafel op de stoep.' },
      { ...keuze('Tonko Bijlsma', 'Ze hebben honger. Hoe houden we ze hier?', [['Een quiz over de straat', 'Wie woont er op nummer negen? Niemand weet het. Het is een geweldige quiz.'], ['Iedereen een stoel opschuiven', 'Nu zit iedereen naast een andere buur. Er wordt gepraat.'], ['Muziek uit een open raam', 'Iemand zet een raam open en een plaat op. Er wordt gedanst, een beetje.']]), kicker: 'Het wachten', label: 'Kies hoe je de buren bezighoudt', say: 'Wachten is makkelijker met een plan.' },
      { kind: 'timing', kicker: 'De lampionnen', help: 'steek aan op de maat van de muziek', goodAt: 2, tagGood: 'lampion-mooi', tagLow: 'lampion-scheef', label: 'Hang de lampionnen aan op de tel', say: 'Eén lijn, twintig lampionnen. Op de maat van de muziek.', rounds: rondes([['De eerste rij.', 'Hij brandt.', 'Hij flakkert.'], ['De rij bij de tafel.', 'Warm licht over de borden.', 'Eén lampion blijft donker.'], ['De laatste boven de straat.', 'De hele straat licht op.', 'Bijna de hele straat.']]) },
    ],
  }),
  zij({
    mid: 'strondleiding', label: 'Een rondleiding zonder toeristen', plek: lm('Grote Markt', [10, 10]),
    intro: ['Op de Grote Markt staat stadsgids Fokko Lanting met een opgestoken paraplu tegen de zon. Zijn rondleiding begint over vijf minuten, en er is nog niemand.', 'Doel: ga naar Fokko, kies waarmee hij begint en loods zijn kleine groep op de tel tussen de fietsers door naar het eerste huis.'],
    outro: 'Fokko staat stil voor een gewoon huis en vertelt wie er woont, wat ze bakken en wie ze missen. De groep luistert alsof het een paleis is.',
    timeUp: 'de groep is zelf op pad gegaan en vindt het ook mooi', costRow: ['Rondgeleid', 'Een groep van vier en één paraplu'], reward: 130,
    tagRows: { 'groep-heel': ['De groep', 'Compleet aangekomen, niemand kwijt'], 'groep-rek': ['De groep', 'Aangekomen, één toerist na een omweg langs een terras'] },
    say: 'De Grote Markt, een stadsgids met een paraplu en een rondleiding zonder publiek.',
    stages: [
      { kind: 'goto', target: lm('Grote Markt', [10, 10]), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar stadsgids Fokko op de Grote Markt', say: 'Zoek de paraplu. Hij steekt boven alles uit.' },
      { ...keuze('Fokko Lanting', 'Waarmee begin ik? Ik heb drie openingen.', [['Met de Martinitoren', 'Iedereen kijkt omhoog. Twee mensen sluiten zich aan.'], ['Met het Goudkantoor', 'Het woord goud werkt. Een gezin komt erbij staan.'], ['Met de duiven op het plein', 'De duiven luisteren niet, maar een toerist wel.']]), kicker: 'De opening', label: 'Kies waarmee de rondleiding begint', say: 'Een goede eerste zin trekt een groep.' },
      { kind: 'timing', kicker: 'De groep', help: 'steek over als het fietspad leeg is', goodAt: 2, tagGood: 'groep-heel', tagLow: 'groep-rek', label: 'Loods de groep over het plein naar het eerste huis', say: 'Fietsers hebben voorrang, volgens de fietsers. Wacht op het gat.', rounds: rondes([['Een rij fietsers.', 'Een gat, en jullie zijn erdoor.', 'Net niet. Iedereen terug.'], ['Een bakfiets met drie kinderen.', 'Ze zwaaien en jullie gaan.', 'Ze zwaaien en jullie wachten.'], ['De overkant.', 'Allemaal aan de overkant.', 'Allemaal, op één na, die al koffie heeft.']]) },
    ],
  }),

  // ---- het Westerkwartier en het Gorecht: groen, rustig, vol gekheid ----
  zij({
    mid: 'wkkloostertuin', label: 'De kruidentuin van Aduard', plek: at('wkkloostertuin'),
    intro: ['Naast de oude abdijkerk van Aduard ligt een kruidentuin, en vrijwilliger Siena Kruizinga zegt dat alle bordjes in de war zijn. Morgen komt er een bus met wandelaars.', 'Doel: ga naar de kruidentuin, kies welk bordje bij welke plant hoort en pluk op het goede moment een bosje voor de thee.'],
    outro: 'De bordjes staan weer goed, of in elk geval anders. Siena zet thee van wat je plukte en vraagt of je het verschil proeft.',
    timeUp: 'Siena heeft de thee al gezet, met wat er toevallig in de pot zat', costRow: ['Geplukt', 'Eén bosje kruiden voor de thee'], reward: 130,
    tagRows: { 'kruid-vers': ['De kruiden', 'Vers geplukt, met de dauw er nog op'], 'kruid-mix': ['De kruiden', 'Een gemengd bosje, met één blad van een stekelige buurman'] },
    say: 'Aduard, een kruidentuin bij de abdijkerk en een stapel verwisselde bordjes.',
    stages: [
      { kind: 'goto', target: at('wkkloostertuin'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de kruidentuin bij de abdijkerk van Aduard', say: 'Achter de kerk, door het lage hek. Siena zit op haar knieën bij de munt.' },
      { ...keuze('Siena Kruizinga', 'Welk bordje hoort bij deze plant? Ruik eerst.', [['Munt', 'Je ruikt eraan en denkt aan tandpasta. Dat klopt.'], ['Citroenmelisse', 'Het ruikt naar citroen en naar zomer. Ook goed.'], ['Salie', 'Zacht en grijs. Siena knikt en zegt niets.']]), kicker: 'Het bordje', label: 'Kies welk bordje bij de plant hoort', say: 'Je neus weet meer dan het bordje.' },
      { kind: 'timing', kicker: 'Het plukken', help: 'knip als de tak stilhangt', goodAt: 2, tagGood: 'kruid-vers', tagLow: 'kruid-mix', label: 'Pluk een bosje voor de thee', say: 'Eén tak per keer, niet de hele plant.', rounds: rondes([['Een tak munt.', 'Netjes geknipt.', 'Je hebt ook een sprietje gras.'], ['De melisse buigt in de wind.', 'Precies boven het blad.', 'Iets te laag.'], ['Het laatste blad.', 'Het bosje is compleet.', 'Het bosje is compleet, met een slakje dat je terugzet.']]) },
    ],
  }),
  zij({
    mid: 'wktoerclub', label: 'Een peloton zonder pijlen', plek: at('wktoerclub'),
    intro: ['Bij Zuidhorn staat de zomerrit van een toerclub van fietsers op leeftijd stil op een kruising. Toerleider Harko Venhuizen zegt dat iemand de kartonnen pijlen heeft omgedraaid.', 'Doel: ga naar de kruising, kies welke kant het peloton op moet en zet de pijlen op het goede moment terug, voordat de koffiestop afkoelt.'],
    outro: 'Het peloton rijdt verder in een rechte lijn, met Harko voorop. Bij de laatste pijl kijkt hij even om, naar een vrouw achteraan met een gele helm.',
    timeUp: 'het peloton heeft de koffiestop gewoon zelf gevonden', costRow: ['Bijgestuurd', 'Eén toerclub en twaalf pijlen'], reward: 130,
    tagRows: { 'pijl-goed': ['De pijlen', 'Allemaal de goede kant op'], 'pijl-bijna': ['De pijlen', 'Bijna allemaal, één wijst naar een weiland'] },
    say: 'Zuidhorn, een kruising, een toerclub en pijlen met een eigen wil.',
    stages: [
      { kind: 'goto', target: at('wktoerclub'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de toerclub op de kruising bij Zuidhorn', say: 'Twaalf fietsers in dezelfde jas, en één man met een kaart.' },
      { ...keuze('Harko Venhuizen', 'Links langs het kanaal of rechts over de dijk?', [['Links, langs het kanaal', 'Vlak en recht. Achteraan zucht iemand opgelucht.'], ['Rechts, over de dijk', 'Mooi uitzicht. Harko kijkt even achterom en twijfelt.'], ['Rechtdoor, naar de koffie', 'Niemand protesteert. Koffie is ook een route.']]), kicker: 'De route', label: 'Kies welke kant het peloton op gaat', say: 'Elke kant komt ergens. Het gaat om wie er achteraan rijdt.' },
      { kind: 'timing', kicker: 'De pijlen', help: 'zet hem vast als de fietsers voorbij zijn', goodAt: 2, tagGood: 'pijl-goed', tagLow: 'pijl-bijna', label: 'Zet de kartonnen pijlen terug op de palen', say: 'Tussen twee fietsers door. Niet in de weg staan.', rounds: rondes([['De eerste paal.', 'De pijl wijst goed.', 'De pijl wijst naar boven.'], ['Een fietser groet je.', 'Je groet terug en de pijl staat.', 'Je groet terug en de pijl valt.'], ['De laatste paal bij de brug.', 'Alles wijst dezelfde kant op.', 'Bijna alles.']]) },
    ],
  }),
  zij({
    mid: 'wkmolen', label: 'Een molen voor het examen', plek: at('wkmolen'),
    intro: ['In Marum staat Aafke Tiemens, vrijwillig molenaar, bij de molen te wachten op haar examinator. Het waait een beetje, maar de wieken staan de verkeerde kant op.', 'Doel: ga naar de molen, kies welke kant de kap op moet en zet op het goede moment de vang los, zodat de wieken draaien als de examinator komt.'],
    outro: 'De wieken draaien. Een oude man met een pet stapt van zijn fiets, kijkt omhoog en zegt dat het niet slecht is. Aafke kleurt tot haar oren.',
    timeUp: 'de examinator is er al en kijkt geduldig naar stilstaande wieken', costRow: ['Gedraaid', 'Eén molen, op de wind gezet'], reward: 130,
    tagRows: { 'molen-vlot': ['De wieken', 'Meteen op gang, als vanzelf'], 'molen-traag': ['De wieken', 'Op gang na een duwtje van de wind'] },
    say: 'Marum, een molen, een examen en een wind die van kant wisselt.',
    stages: [
      { kind: 'goto', target: at('wkmolen'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar Aafke bij de molen in Marum', say: 'De molen steekt boven de daken uit. Aafke staat onderaan met een windvaantje.' },
      { ...keuze('Aafke Tiemens', 'Waar komt de wind vandaan? De kap moet ernaartoe.', [['Uit het westen, over de weilanden', 'Het gras buigt de goede kant op. Aafke draait mee.'], ['Uit het zuiden, van de bossen', 'De bladeren ritselen. Het is een gok, maar een goede.'], ['Kijk naar de vlag van het café', 'De vlag weet het altijd. Aafke lacht om zichzelf.']]), kicker: 'De wind', label: 'Kies waar de kap naartoe moet', say: 'Een molen draait op de wind, niet op hoop.' },
      { kind: 'timing', kicker: 'De vang', help: 'laat los als de wind aantrekt', goodAt: 2, tagGood: 'molen-vlot', tagLow: 'molen-traag', label: 'Zet de vang los op het goede moment', say: 'Niet te vroeg. De wind moet er klaar voor zijn.', rounds: rondes([['Een zuchtje wind.', 'De wieken kraken.', 'Er gebeurt niets.'], ['Een vlaag over het land.', 'Een kwart slag.', 'Een tikje.'], ['De wind trekt aan.', 'Ze draaien.', 'Ze draaien toch.']]) },
    ],
  }),
  zij({
    mid: 'wkstilleles', label: 'Windstil op het Zuidlaardermeer', plek: at('wkstilleles'),
    intro: ['Bij Noordlaren geeft zeilinstructeur Roelina Wubs les op het Zuidlaardermeer. Eén bootje ligt al een half uur stil midden op het meer, met twee leerlingen die niet zwaaien.', 'Doel: ga naar de steiger, kies hoe je het bootje terughaalt en gooi op het goede moment de lijn, zodat Roelina het binnen kan trekken.'],
    outro: 'Het bootje ligt weer aan de steiger. De twee leerlingen stappen langzaam uit, alsof ze ergens van wakker worden, en vragen of ze morgen weer mogen.',
    timeUp: 'het bootje is vanzelf teruggedreven, heel langzaam en heel tevreden', costRow: ['Binnengehaald', 'Eén bootje en twee stille zeilers'], reward: 130,
    tagRows: { 'lijn-raak': ['De lijn', 'In één keer raak, aan de boeg'], 'lijn-nat': ['De lijn', 'Raak na een nat begin'] },
    say: 'Noordlaren, het Zuidlaardermeer, een steiger en een bootje dat niet terug wil.',
    stages: [
      { kind: 'goto', target: at('wkstilleles'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de steiger van de zeilschool bij Noordlaren', say: 'Aan het eind van de steiger staat Roelina met een fluitje dat ze niet gebruikt.' },
      { ...keuze('Roelina Wubs', 'Er is geen wind. Hoe krijgen we ze terug?', [['Wachten op een briesje', 'Roelina kijkt naar het water. Het water kijkt terug.'], ['Met de rubberboot erheen', 'De motor slaat aan. De twee in het bootje kijken alsof ze gestoord worden.'], ['Een lange lijn vanaf de steiger', 'Roelina knikt. Dat is de rustigste manier.']]), kicker: 'De aanpak', label: 'Kies hoe je het bootje terughaalt', say: 'Er is geen haast. Alleen een les die eigenlijk al voorbij is.' },
      { kind: 'timing', kicker: 'De lijn', help: 'gooi als het bootje naar je toe draait', goodAt: 2, tagGood: 'lijn-raak', tagLow: 'lijn-nat', label: 'Gooi de lijn naar het bootje', say: 'Mik op de boeg, niet op de zeilers.', rounds: rondes([['Het bootje draait een kwartslag.', 'De lijn vliegt goed.', 'Hij valt in het water.'], ['Een eend zwemt ertussen.', 'Over de eend heen.', 'De eend kijkt beledigd.'], ['De boeg wijst naar de steiger.', 'Raak.', 'Raak, na een nat begin.']]) },
    ],
  }),
  zij({
    mid: 'wkcourgette', label: 'De grootste courgette van Glimmen', plek: at('wkcourgette'),
    intro: ['In de volkstuinen van Glimmen wil Truus Holtkamp haar courgette laten wegen voor de zomerwedstrijd. Ze zweert dat hij gisteren nog kleiner was, en ze vertrouwt het niet.', 'Doel: ga naar de volkstuin, kies wie er volgens jou achter zit en draag de courgette op het goede moment naar de weegschaal van de jury.'],
    outro: 'De courgette ligt op de weegschaal en is de zwaarste van het complex. De buurman achter de heg kijkt heel aandachtig naar zijn eigen bonen.',
    timeUp: 'de jury heeft gewogen zonder Truus, en ze is nog boos op niemand in het bijzonder', costRow: ['Gewogen', 'Eén courgette, verdacht groot'], reward: 120,
    tagRows: { 'courgette-heel': ['De courgette', 'Heel aangekomen, zonder een deuk'], 'courgette-deuk': ['De courgette', 'Aangekomen met een kleine deuk die de jury vergeeft'] },
    say: 'Glimmen, de volkstuinen en een courgette die in de nacht groeit.',
    stages: [
      { kind: 'goto', target: at('wkcourgette'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de volkstuin van Truus in Glimmen', say: 'Het tuintje met de vogelverschrikker in een oude regenjas.' },
      { ...keuze('Truus Holtkamp', 'Iemand zit aan mijn courgette. Wie denk jij?', [['Een slak met grote plannen', 'Truus kijkt de slak lang aan. De slak blijft rustig.'], ['De merel op het hek', 'De merel vliegt weg. Dat vindt Truus verdacht.'], ['De buurman achter de heg', 'Achter de heg valt een gieter om. Truus zegt niks, maar onthoudt het.']]), kicker: 'De verdachte', label: 'Kies wie er achter de groei zit', say: 'Iedereen in een volkstuin is verdacht. Kies er één.' },
      { kind: 'timing', kicker: 'De courgette', help: 'stap over het pad als het vrij is', goodAt: 2, tagGood: 'courgette-heel', tagLow: 'courgette-deuk', label: 'Draag de courgette naar de jury', say: 'Hij is zwaar en glad. Twee handen.', rounds: rondes([['Over het grindpad.', 'Stevig vast.', 'Hij glijdt een beetje.'], ['Langs de bonen van de buurman.', 'Je kijkt niet opzij.', 'Je kijkt wel opzij.'], ['De tafel van de jury.', 'Hij ligt op de weegschaal.', 'Hij rolt op de weegschaal.']]) },
    ],
  }),
  zij({
    mid: 'wkvlieger', label: 'Een vlieger op de heuvel van Kardinge', plek: at('wkvlieger'),
    intro: ['Op de heuvel bij Kardinge probeert Fenneke Stuut een vlieger op te laten zo groot als een deur. Het is zacht zomerweer en de vlieger wil vooral liggen.', 'Doel: ga naar de heuvel, kies de kant waarop je loopt en vier de lijn op het goede moment, zodat de vlieger opstijgt.'],
    outro: 'De vlieger hangt boven de heuvel, niet hoog maar heel zeker. Fenneke kijkt niet naar de vlieger maar naar een flat aan de overkant.',
    timeUp: 'de vlieger ligt in het gras en Fenneke noemt het een rustdag', costRow: ['Opgelaten', 'Eén vlieger, laag maar trots'], reward: 120,
    tagRows: { 'vlieger-hoog': ['De vlieger', 'In één keer in de lucht'], 'vlieger-laag': ['De vlieger', 'In de lucht na twee buitelingen'] },
    say: 'Kardinge, een heuvel, weinig wind en een vlieger zo groot als een deur.',
    stages: [
      { kind: 'goto', target: at('wkvlieger'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar Fenneke op de heuvel bij Kardinge', say: 'Boven op de heuvel, naast een vlieger die in het gras ligt te zonnen.' },
      { ...keuze('Fenneke Stuut', 'Welke kant lopen we op? Ik heb een gevoel.', [['De heuvel af, tegen de wind in', 'Je rent. De vlieger komt achter je aan als een hond.'], ['Over de top, langs het pad', 'Lang en vlak. De vlieger denkt erover na.'], ['Blijven staan en wachten', 'Fenneke zegt dat dit ook een techniek is. Het is haar techniek.']]), kicker: 'De aanloop', label: 'Kies de kant waarop je loopt', say: 'Een vlieger heeft wind nodig, of iemand die rent.' },
      { kind: 'timing', kicker: 'De lijn', help: 'vier als de vlieger trekt', goodAt: 2, tagGood: 'vlieger-hoog', tagLow: 'vlieger-laag', label: 'Vier de lijn op het goede moment', say: 'Als hij trekt, geef je mee. Niet eerder.', rounds: rondes([['De vlieger komt los.', 'Hij stijgt.', 'Hij duikelt.'], ['Een vlaag.', 'Je geeft lijn.', 'Je geeft te veel lijn.'], ['Hij hangt stil.', 'Laag, maar hij hangt.', 'Hij hangt, scheef maar trots.']]) },
    ],
  }),
];

export function buildZijGebied2Defs({ map, walk }) {
  return ZIJ_GEBIED2_BRON.map((z) => {
    const { plek, ...def } = z;
    return { ...def, start: startVan(plek, map, walk) };
  });
}

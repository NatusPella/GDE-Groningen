// The story as one continuous list of steps, without acts (#1359), with what happens to every existing mission
// and activity (#1360). Data plus a few pure readers; nothing here changes how the live story (storyarc_nieuw.js,
// ARC_ID 'nieuw') runs yet: the live STEPS keep their ids, order and saves. This list is the plan the next rounds
// move the live story towards (docs/verhaal/bijbel-28-11, part 1 sections 4 and 6).
//
// Step fields
//   id        an existing step id of storyarc_nieuw.js ('M01', 'N3', ...) or a new id 'h<chapter>-<name>' (lowercase,
//             so it never clashes with an existing id)
//   ch        chapter 1..16 (the main line), 'nazomer' for the free summer after the finale
//   area      one of AREAS: where the step plays (the region of the map, see regions.js)
//   goal      one sentence in Dutch: what the player does (the HUD goal, starts with a verb)
//   fn        what the step does for the story (the diary line)
//   figure    the one new side character this step introduces, or null (every name is introduced once)
//   knows     what the player knows after this step (feeds the recap card "Waar waren we?")
//   unlocks   (optional) what opens: a career, a vehicle or a job
//   decision  (existing steps) 'keep' | 'rewrite' | 'move': what #1360 decided; new steps have none
//   voice     (existing steps) 'recorded' (the line keeps its recording) | 'silent' (rewritten: silent until the next
//             recording round, scripts/voice_wacht.json)
//
// Multiplayer (Samen spelen): the world belongs to whoever opened the game; the step progress and the reward are per
// player (#429); a guest plays along without the story conversations of another player and a moved mission never
// blocks a guest at another stage (the gate works per player). Careers are always open to joiners.
// Saves: a step that moves in the live story gets the ADDED_STEPS / passedBetweenSteps treatment of storyarc.js and a test in the same
// commit. H11 to H16 and the slot are live since 28-11 (#1380 to #1387); old saves are read in the order of the release before the
// chapter line (storylegacy.js, scripts/storymigratie_h11h16_test.mjs).

import { PLAN_BLOKKEN } from './storysteps_loopbanen.js';
import { DIEPTE_PLAN } from './storyarc_depth_h5h6h12.js';
import { DIEPTE_PLAN as DIEPTE_PLAN_CA } from './storysteps_depth_city_air.js';
import { u40Plan } from './u40_kennismaking_data.js';
import { diepteBeginPlan } from './first_days_data.js';

export const AREAS = ['stad', 'waddenkust', 'hogeland', 'veenkolonien', 'westerkwartier', 'oldambt', 'westerwolde', 'lucht', 'provincie'];

export const CHAPTERS = {
  1: { title: 'Verhuisdag', part: 'kennismaking' },
  2: { title: 'De straat', part: 'kennismaking' },
  3: { title: 'De stad is een derde hoofdpersoon', part: 'kennismaking' },
  4: { title: 'Het eerste Noorden', part: 'kennismaking' },
  5: { title: 'Het erf', part: 'loopbaan boer' },
  6: { title: 'Het veld', part: 'loopbaan voetbal' },
  7: { title: 'De dienst', part: 'loopbaan vervoer' },
  8: { title: 'Het water', part: 'loopbaan water' },
  9: { title: 'De lucht', part: 'eigen verhaalstuk' },
  10: { title: 'De stad reageert', part: 'loopbanen verweven' },
  11: { title: 'Het recept', part: 'snackwagen en slot' },
  12: { title: 'De bal', part: 'snackwagen en slot' },
  13: { title: 'De provincie rond', part: 'snackwagen en slot' },
  14: { title: 'Zuidwaarts', part: 'snackwagen en slot' },
  15: { title: 'De wagen', part: 'snackwagen en slot' },
  16: { title: 'Het Ontzet', part: 'snackwagen en slot' },
  nazomer: { title: 'Nazomer', part: 'nazomer' },
};

// Hand-picked helper: s(id, ch, area, goal, fn, figure, knows, extra)
const s = (id, ch, area, goal, fn, figure, knows, extra = {}) => ({ id, ch, area, goal, fn, figure, knows, ...extra });
const keep = { decision: 'keep', voice: 'recorded' };
const move = { decision: 'move', voice: 'recorded' };
const rewrite = { decision: 'rewrite', voice: 'silent' };

export const STORY_STEPS = [
  // ---- H1 Verhuisdag (het eerste uur: opening, eerste overwinning, eerste bijbaan, eerste verkenning buiten de stad)
  s('M00', 1, 'stad', 'Verhuis de spullen van het studentenhuis naar de flat in Paddepoel.', 'De opening: Tammo en Tessa plagen elkaar bij de verhuizing en op de radio van Rikus klinkt Nachtstreek.', 'Rikus', 'Tammo en Tessa zijn net afgestudeerd en werkloos; de Escapade is hun enige bezit.', { ...keep, note: 'de opening zelf blijft zoals hij is (vaste film); radiospot en bord staan in h1-vismarkt' }),
  ...diepteBeginPlan(s, 'h1x-flat'), // verhaaldiepte 29-11 (first_days_data.js)
  s('h1-vismarkt', 1, 'stad', 'Loop met Tessa over de Vismarkt naar het Martinikerkhof.', 'Een grap van drie seconden: een radiospot van Us Mem Snacks en een bord Vrije standplaats op de Vismarkt; Tessa zou daar wel willen staan.', null, 'Er gaat een Fries snackbedrijf rond (Us Mem Snacks) en op de Vismarkt hangt een bord Vrije standplaats, aan te vragen bij een Commissie.', {}),
  s('M01', 1, 'stad', 'Rij voor Berend zijn bakkie door de stad zonder een kras.', 'De eerste kleine overwinning en de eerste euro\'s; Berend vertelt over een Fries in een blauw colbert die contant een bakkie wilde kopen.', 'Berend', 'Rijden loont, en een onbekende Fries wil ergens contant mee betalen.', keep),
  ...diepteBeginPlan(s, 'h1x-bakkie', 'h1x-bakkierit'),
  s('N1', 1, 'stad', 'Draag de kopieermachine de trap op voor Sjabbe.', 'De eerste bijbaan: klusjes, dertig euro en een man die niets vraagt.', 'Sjabbe', 'Een klusje levert geld op; Sjabbe is iemand die je kunt vragen.', { ...keep, unlocks: 'klussen' }),
  ...diepteBeginPlan(s, 'h1x-kopieer'),
  s('N3', 1, 'westerkwartier', 'Breng soep naar Beppe in het Westerkwartier.', 'De eerste verkenning buiten de stad; Beppe ontmoet Tessa en zegt: Jullie zijn vrienden.', 'Beppe', 'Beppe is Tammo\'s Friese oma en haar keuken is een plek om langs te komen.', { ...keep, decision: 'keep', note: 'locatie binnen de provinciegrens' }),
  ...diepteBeginPlan(s, 'h1x-verken'),
  s('W1', 1, 'stad', 'Loop met Tessa na een lange dag nog een friet halen.', 'Het zaadje van Tessa\'s liefde voor snacks en van het recept (de pot mosterd van Oma, Oma\'s eierballen).', null, 'Tessa houdt van snacks en van haar oma, en Tammo en zij willen elkaar niet kwijt.', keep),

  // ---- H2 De straat
  s('N2', 2, 'stad', 'Haal de duif van de gang voor buurman Veldkamp.', 'Veldkamp als buurman; hij vraagt of ze al zijn begonnen en kondigt Bert aan.', 'Veldkamp', 'Veldkamp woont naast hen en bemoeit zich ermee.', move),
  s('h2-scooters', 2, 'stad', 'Ruim samen de scooters op van de stoep voor het huis.', 'Sander Poelman is de rivaal die ook snacks wil en ze de stoep uit pest.', 'Sander Poelman', 'Sander is een rivaal.', {}),
  ...diepteBeginPlan(s, 'h2x-slalom'),
  s('J1', 2, 'stad', 'Lees de brief van de gemeente die bij de flat op de mat ligt.', 'De eerste bureaucratische grap: een kenmerk en een afzender, J. Terpstra, voorzitter van de Commissie Standplaatsen Noord.', 'Jelle Terpstra', 'Er bestaat een Commissie voor standplaatsen en een voorzitter die Jelle heet.', move),
  s('h2-bon', 2, 'stad', 'Ga naar Hoofdagent Wolthuis voor de parkeerbon op de Escapade.', 'Politie als komische bijrol: precies, plechtig en altijd met een artikel erbij.', 'Hilda Wolthuis', 'De politie in de wijk neemt regels heel serieus.', {}),
  ...diepteBeginPlan(s, 'h2x-stempel', 'h2x-route'),
  s('M02', 2, 'stad', 'Pin geld bij de automaat met de hulp van Sjabbe.', 'Een kleine opdracht over geld pinnen; de loketbediende staat al klaar voor het Loket.', 'de loketbediende', 'Zonder papieren en pasjes kom je nergens.', move),
  s('N4', 2, 'stad', 'Rij een eerste taxironde met een formulier.', 'De proefrit met een taxi.', null, 'Een taxi rijden is werk.', { ...keep, unlocks: 'taxi' }),
  ...diepteBeginPlan(s, 'h2x-proefrit', 'h2x-duif', 'h2x-paddepoel', 'h2x-loket'),
  s('M03', 2, 'stad', 'Lever formulier 14-B in bij het Loket voor het werkbewijs.', 'Het werkbewijs, de eerste bureaucratische grap (bezwaartermijn zes weken) en een korte ontmoeting met Jelle zelf die het werkbewijs stempelt.', null, 'Jelle is bureaucraat, een standplaats is iets waarvoor iemand vecht en het werkbewijs is binnen.', { ...rewrite, unlocks: 'kantoor' }),

  // ---- H3 De stad is een derde hoofdpersoon
  s('h3-omroeper', 3, 'stad', 'Luister op de Grote Markt naar de Stadsomroeper.', 'De omroeper leest een besluit van Jelle voor en laat zien hoe de stad nieuws maakt.', 'Hayo Prins', 'Op de Grote Markt hoor je wat de Commissie besluit.', {}),
  s('h3-bert', 3, 'stad', 'Bezoek Bert en zijn duiven op het dak bij het station.', 'Bert, aangekondigd door Veldkamp, en zijn duiven geven een blik op de stad van boven; daar zie je elke nacht een zwarte trekker bij het museum.', 'Bert', 'De stad heeft van boven een eigen leven, vol duiven.', {}),
  s('h3-koos', 3, 'stad', 'Vraag Koos op de Vismarkt wie de standplaatsen koopt.', 'De visboer die alles weet en niets zegt: onder zijn weegschaal ligt dezelfde brief met dezelfde stempel.', 'Koos Zijlema', 'Alle brieven over standplaatsen hebben één stempel, en dus één afzender.', {}),
  s('M05', 3, 'stad', 'Win de fietsrace en het padelduel van Sjoerd.', 'Stadsminigame: wind tegen, beide kanten op.', 'Sjoerd', 'De stad heeft sport en Sjoerd daagt iedereen uit.', { ...rewrite, unlocks: 'padel' }),
  s('h3-fiets', 3, 'stad', 'Laat bij Hidde de kromme trapper van Tammo rechtzetten.', 'De fietsenmaker met een filosofie; hij wijst naar het fietsendepot bij het station.', 'Hidde Stelling', 'Hidde maakte de eerste fiets van Tammo, en het fietsendepot zoekt handen.', {}),
  s('N10', 3, 'stad', 'Proef een middag op het terras bij de terrasgast.', 'Horeca-proeven: eten en bedienen als eerste aanzet tot de snackwagen.', 'de terrasgast', 'Horeca is werk en lekker eten is een vak.', { ...move, unlocks: 'horeca' }),
  s('h3-kiezelweek', 3, 'stad', 'Speel de Kiezelweek van vijf jaar geleden op het Academiegebouw.', 'Een speelbare flashback: de valse start, de gedeelde pen, en Tammo ontdekt dat de Oma van de straat Tessa\'s oma is.', null, 'Tammo en Tessa werden vrienden in de Kiezelweek.', {}),
  s('h3-borrel', 3, 'stad', 'Ga naar de borrelcommissie in het Ebbingekwartier.', 'De studentenvereniging met een verbazingwekkend serieuze borrelcommissie bestelt tweehonderd eierballen, onder voorwaarde van een wagen.', 'Floris Veltman', 'De eerste klant gelooft in een wagen die er nog niet is.', {}),
  s('h3-concierge', 3, 'stad', 'Laat je affiche stempelen bij het prikbord van de Oosterpoort.', 'De conciërge met een eigen regeringsstijl hangt het eerste affiche van het duo naast dat van Us Mem Snacks.', 'Mevrouw Venema', 'Het eerste affiche van het duo hangt, naast dat van Jelle.', {}),
  s('h3-plantsoen', 3, 'stad', 'Eet friet op een deken in het Noorderplantsoen.', 'Een rustige scène van Tammo en Tessa; de buurvrouw met het vergrootglas meet de afstand en leest de bordjes van de Commissie.', 'Mevrouw Sikkema', 'De Commissie heeft ook de ijskar bij de vijver gekocht, en Tammo en Tessa komen dichter bij elkaar.', {}),
  ...u40Plan(s), // 40-uurbrief 29-11: speelbare gewone dagen (u40_kennismaking_data.js)
  s('h3-euroborg', 3, 'stad', 'Praat met de terreinknecht van de Euroborg over het vrijgehouden stuk gras.', 'Siebe Lubbers maait al dertig jaar het veld en wijst naar het bord van de Commissie: een stuk gras, vastgehouden voor een kraam die er niet is.', 'Siebe Lubbers', 'Ook bij de Euroborg hangt dezelfde stempel van de Commissie.', {}),
  s('h3-oosterhaven', 3, 'stad', 'Ga naar schipper Wobbe aan de Oosterhaven en lees het bordje op de steiger.', 'De schipper van de Zwaluw schildert zijn boot elke zomer opnieuw; de steiger is sinds vorige week van de Commissie, met dezelfde stempel.', 'Wobbe Reitsma', 'De stempel hangt ook aan het water, en de Zwaluw blijft varen.', {}),
  s('N8', 3, 'stad', 'Eet een avond bij Oma Trijntje.', 'Oma Trijntje legt 1953 en de Snackprijs uit als een gerecht van vijf ingrediënten en vijf vrienden (nog geen geheim).', 'Oma Trijntje', 'Oma Trijntje won in 1953 de Snackprijs, Jelles oma werd tweede, en het prikbord heeft vijf namen.', move),

  // ---- H4 Het eerste Noorden
  s('T1', 4, 'hogeland', 'Neem de trein naar Warffum.', 'De eerste treinreis; Tessa wordt stil.', null, 'De provincie is groter dan de stad.', keep),
  s('M09', 4, 'hogeland', 'Breng de eieren van Geesje heel aan.', 'Eieren als zaadje van het recept, nog zonder uitleg.', 'Geesje', 'Eieren van het land zijn waardevol.', keep),
  ...diepteBeginPlan(s, 'h4x-wierde'),
  s('K1', 4, 'hogeland', 'Loop over het land achter de pastorie.', 'Geesje en haar land: een rustige verkenning.', null, 'Het Noorden is wijd en rustig.', keep),
  s('h4-beheer', 4, 'hogeland', 'Luister op het dorpsplein van Warffum naar de omroeper.', 'Hayo leest een besluit van de Commissie voor: het Warffum-gebied komt in beheer; ondertekend door J. Terpstra, in viervoud. Geesje beklaagt zich over de kippen.', null, 'De Commissie Standplaatsen Noord besluit ook buiten de stad, en Jelle Terpstra tekent.', {}),
  s('T2', 4, 'waddenkust', 'Neem de streekbus naar Zoutkamp.', 'De bus brengt hen naar de kust.', null, 'Met de bus kom je overal in de provincie.', { ...keep, unlocks: 'bus' }),
  s('N6', 4, 'waddenkust', 'Hengel een dag op het water bij Klaas.', 'Een rustige dag aan het water; Klaas leert hen hengelen.', 'Klaas', 'Hengelen is een rustig vak aan het water.', { ...keep, unlocks: 'hengelen' }),
  s('N5', 4, 'waddenkust', 'Bezoek hoeve Zeldenrust bij Oom Hindrik op de Waddendijk.', 'Tessa melkt, Tammo valt in de sloot; Oom Hindrik wijst naar de dijk: Doar achter is niks meer.', 'Oom Hindrik', 'Oom Hindrik heeft een hoeve en zoekt een nieuwe boer.', rewrite),
  s('h4-aaltje', 4, 'waddenkust', 'Ga naar het erf: Tante Aaltje heeft stoelen neergezet.', 'Oom Hindrik is naar Huize Waddenzicht; Tante Aaltje zet twee stoelen op één bank (Jullie zien er goed uit. We zijn collega\'s. Natuurlijk.) en Beppe belt Tammo, die ontkent.', 'Tante Aaltje', 'De provincie is open en Oom Hindriks erf zoekt een nieuwe boer.', { unlocks: 'provincie' }),
  s("h4y-markt", 4, "hogeland", "Loop naar de boerenmarkt op het dorpsplein van Warffum.", "Tante Aaltje staat met een kraam op het plein en kan hulp bij het wegen gebruiken; het besluit eist alles per gram.", null, "Wie in Warffum verkoopt, moet op de gram wegen.", {}),
  s("h4y-kraam", 4, "hogeland", "Weeg drie rondes af bij de boerenmarktkraam.", "Speelblok: kaas, aardappelen en bessen wegen op de gram (bijbaan Boerenmarktkraam).", null, "Tante Aaltje vertrouwt jullie met haar kraam.", {}),
  s("h4y-eieren", 4, "hogeland", "Ga naar Geesje bij de pastorie.", "Geesje laat haar eieren zien en zegt dat eerst de melk weg moet en de buren soep koken.", null, "Geesjes eieren zijn de beste van het Hogeland.", {}),
  s("h4y-melk", 4, "hogeland", "Rij drie melkritten met de tankwagen.", "Speelblok: melk ophalen en op tijd afleveren (bijbaan Melkrijder).", null, "De melk van het dorp komt aan.", {}),
  s("h4y-soep", 4, "hogeland", "Breng drie rondes soep rond per fiets.", "Speelblok: soep rondbrengen zonder te knoeien (bijbaan Soepkoerier Zoep).", null, "Na het besluit koken de buren voor elkaar.", {}),
  ...diepteBeginPlan(s, 'h4x-melken', 'h4x-melkwerk', 'h4x-dijk', 'h4x-dorpen', 'h4x-bel'),

  // ---- H5 Het erf (boer)
  s('h5-notaris', 5, 'hogeland', 'Hoor bij de notaris de akte van de schenking.', 'Oom Hindrik schenkt de hoeve aan Tammo en Tessa die zijn koeien begreep; hij overlijdt niet.', 'de notaris', 'De hoeve is van hen.', {}),
  s('h5-mand', 5, 'stad', 'Ga naar huis: er staat een mand soep voor de deur.', 'Beppe stuurt soep voor de eerste avond als boeren; hint 3 aan Tammo (Zij past op een erf. Jij ook, als zij erbij is.); Tammo geeft Tessa de autosleutel voor de markt (vertrouwenstaak 1).', null, 'Tammo vertrouwt Tessa de rode auto toe, en Beppe weet meer dan ze zegt.', {}),
  s('J3', 5, 'hogeland', 'Drink koffie bij Tessa\'s ouders in Siddeburen.', 'Tessa\'s wortels: ze komt van het platteland.', null, 'Tessa komt van een boerenfamilie.', move),
  s('h5-ypie', 5, 'hogeland', 'Help buurboer Ypie Boekema met de melkronde.', 'Ypie melkt al een week mee; de buurt helpt.', 'Ypie Boekema', 'Buren op het platteland helpen elkaar.', {}),
  s('h5-weer', 5, 'hogeland', 'Vraag Boer Foppe bij Usquert wanneer het hooi droog is.', 'Foppe antwoordt elke vraag met het weer (een beetje druilerig is storm) en stuurt hen door naar de loonwerker.', 'Boer Foppe', 'Op het Hogeland antwoordt men in weer, en een beetje druilerig is storm.', {}),
  s('M10', 5, 'hogeland', 'Zie hoe de zwarte trekker-limo het erf op en af rijdt.', 'Jelle overhandigt zelf een brief (Warffum in beheer) vanuit het limoraam; Durk en Douwe zitten aan het stuur.', 'Durk en Douwe', 'De zwarte limo is van Jelle, en de Commissie heeft Warffum in beheer.', { ...rewrite, unlocks: 'jelle' }),
  s('A1', 5, 'hogeland', 'Oogst de bieten bij Hoogkerk.', 'Minigame boer; Tessa herkent de eieren als Oma\'s eieren (zaadje 2).', null, 'Boeren is een loopbaan met rangen (Knecht, Pachter, Boer, Akkerbaas).', { ...keep, unlocks: 'boer' }),
  s('h5-loonwerker', 5, 'hogeland', 'Help loonwerker Eelko bij Uithuizen met de hekken.', 'Eelko geeft elke machine een naam en maait het gras van Zeldenrust als zij een ochtend de hekken doen; hij noemt het Oogstfeest.', 'Eelko', 'Een loonwerker maait voor de hele streek, en zijn machines hebben een naam.', {}),
  s('h5-oogstfeest', 5, 'hogeland', 'Praat op het erf van Zeldenrust met bietenkoningin Mintje over het Oogstfeest.', 'Het Oogstfeest wordt bij hen op het erf gevierd; Mintje wijst de tafels aan, Geesje de eieren en Anneke de soep.', 'Mintje', 'Het Oogstfeest komt naar het erf van Zeldenrust, en de hele streek komt.', {}),
  s("h5y-wieden", 5, "hogeland", "Doe drie bijbanen op eigen land bij Zeldenrust.", "Het onkruid staat hoger dan de hekken; boerenwerk is gewoon werk, drie bijbanen achter elkaar.", null, "Zeldenrust is hun land en het werk is echt.", {}),
  s("h5y-hooi", 5, "hogeland", "Rij drie balenritten voor Foppe.", "Foppe weet het weer; het hooi is droog en moet vandaag binnen.", null, "Het hooi gaat binnen als het droog is.", {}),
  s("h5y-bieten", 5, "hogeland", "Rooi drie keer bieten voor Mintje.", "De bieten moeten voor het Oogstfeest van het land.", null, "Het Oogstfeest wordt met eigen bieten gevierd.", {}),
  s("h5y-kraam", 5, "hogeland", "Doe drie rondes achter de kraam op de boerenmarkt.", "De groenten van Zeldenrust gaan naar de boerenmarkt.", null, "De groenten van het erf worden verkocht.", {}),
  s("h5y-erf", 5, "hogeland", "Bestier het erf een middag: vier bijbanen.", "Tante Aaltje en Ypie drinken thee en kijken toe.", null, "Zij kunnen het erf een middag zelf aan.", {}),

  // ---- H6 Het veld (voetbal)
  s('h6-invaller', 6, 'hogeland', 'Val in bij VV De Hoek op zondag.', 'De linksbuiten van de dorpsclub ligt eruit; Eppo vraagt Tessa en de ploeg heeft haar nodig.', 'Eppo Rozema', 'Voetbal begint met een dorpsclub; Tessa kan voetballen.', {}),
  s('V1', 6, 'hogeland', 'Haal voetbalschoenen en papieren voor Tessa.', 'Tammo regelt schoenen en papieren; de handschoen blijft in zijn jaszak.', null, 'Tammo steunt Tessa vanaf de lijn.', { ...rewrite, unlocks: 'voetbal' }),
  s('h6-bord', 6, 'hogeland', 'Ga naar het sportpark van De Hoekers voor het bord.', 'Hayo leest besluit zestien voor: geen bord langs de weg voor De Hoekers (het bord van de Commissie hangt er nog niet); Albert hangt het aan het eigen hek; Tammo houdt Tessa\'s tas vast.', 'Albert Teuben', 'De Commissie bemoeit zich met een dorpsclub, en een bord mag aan het eigen hek.', {}),
  s('h6-scheids', 6, 'hogeland', 'Speel een oefenwedstrijd op het veld van De Hoekers.', 'Scheidsrechter Marten ziet het niet en het scorebord klopt nooit; Eppo zegt alleen ja, goed zo.', 'Marten', 'Een dorpswedstrijd heeft een scheidsrechter die niets ziet, en dat is de lol.', {}),
  s('V2', 6, 'veenkolonien', 'Train voor het eerst in Veendam.', 'De eerste ladderstap; Femke, de keeper, kent Tessa van het dorpsteam.', 'Femke', 'Voetbal is een ladder van dorp naar Euroborg.', rewrite),
  s('V3', 6, 'veenkolonien', 'Speel de eerste wedstrijd.', 'De eerste wedstrijd: het is jouw avond.', null, 'Voetbal heeft een eigen ladder, teams en seizoenen.', rewrite),
  s('h6-cafe', 6, 'hogeland', 'Ga na de wedstrijd naar het terras van café De Wierde in Baflo.', 'Harmke geeft het team op voor het dorpstoernooi; wie wint, betaalt niet; en in Bedum is de toren beboet.', 'Harmke', 'Het dorp zit na afloop bij elkaar, en het team doet mee aan het dorpstoernooi.', {}),

  // ---- H7 De dienst (vervoer, minimaal verhaal)
  s('D1', 7, 'stad', 'Stap mee in de laatste bus naar huis van Dries Oltmans.', 'Dries rijdt al dertig jaar de laatste bus naar Winsum, met zijn eigen koffiekan en een groet voor iedereen. Mevrouw Wassink vraagt of ze getrouwd zijn. Zijn rug protesteert.', 'Dries Oltmans', 'Dries is de vaste chauffeur van de bus naar huis en heeft last van zijn rug.', { decision: 'rewrite', voice: 'silent', note: 'nieuw live (28-11, #1375): vervangt de plan-stap h7-dries; migratie via ADDED_STEPS' }),
  s('D2', 7, 'hogeland', 'Neem bij de halte in Winsum de dienst van Dries over.', 'Dries ligt op de bank; Annemarie van de centrale belt, Tammo parkeert de bus en Tessa maakt het rooster. De loopbaan vervoer opent.', 'Annemarie', 'Vervoer heeft een rooster, Noorderspoor betaalt per dienst en iemand moet de bus rijden.', { decision: 'rewrite', voice: 'silent', unlocks: 'vervoer', note: 'nieuw live (28-11, #1375)' }),
  s('N7', 7, 'hogeland', 'Rij de streekbus naar Winsum.', 'Een eerste dienst als vervanger.', 'de buschauffeur', 'Een dienst rijden is een vak met rangen.', move),
  s('h7g-winkel', 7, 'hogeland', "Sta in de rij bij de rijdende winkel van Reinder in Eenrum.", "Reinder verkoopt alles wat je vergeten bent en het weer van morgen gratis; de rij is een praatje, en Tammo en Tessa krijgen de eerste krentenbol.", 'Reinder', "Op het Hogeland komt de winkel naar je toe, en het praatje hoort erbij.", {}),
  s('h7g-pieper', 7, 'veenkolonien', "Help Annechien in Wildervank een naam te zoeken voor een nieuwe aardappel.", "Annechien geeft elk nieuw ras een naam die honderd jaar mee moet; rij zeventien heeft er nog geen, en ze schrijft een idee op als ze Tammo en Tessa naast elkaar ziet staan.", 'Annechien', "In de Veenkoloniën is alles recht, behalve de namen van de aardappels.", {}),
  s('h7-wijziging', 7, 'hogeland', 'Zie bij de halte in Winsum hoe Jelle de dienstregeling wijzigt.', 'Jelle plakt een bord TIJDELIJKE WIJZIGING op de halte (veertig meter verder, bezwaar zes weken); Mevrouw Wassink telt de meters en Dries zegt dat ze een goed koppel zijn (jelle-ontmoeting, middenboog).', null, 'De Commissie bepaalt ook de lijnen, en Dries vindt dat ze een goed koppel zijn.', { note: 'nieuw live (28-11, #1375): bijfiguren Mevrouw Wassink en Dries uit D1; scène in docs/verhaal/nieuw/09-script-h7h10.md' }),
  s('h7-rotonde', 7, 'westerkwartier', "Praat met Jikke op de rotonde bij Leek.", "Jikke meet een rotonde waar Leek en Nuis al veertig jaar ruzie over hebben; Tessa stelt een derde naam voor en Jikke denkt erover na.", "Jikke", "In het Westerkwartier is een rotonde een ruzie met een verkeersbord.", {}),
  s('h7-pannenkoekenschip', 7, 'westerkwartier', "Eet een pannenkoek bij Hielke aan het Leekstermeer.", "Hielke bakt aan boord van een schip dat nooit vaart; niks bestaat niet op zijn menu, dus Tammo krijgt alles.", "Hielke", "Aan het Leekstermeer ligt een schip dat blijft liggen, want dan kan het nooit stranden.", {}),
  s('h7-houtwal', 7, 'westerkwartier', "Zit bij Hennie op het bankje langs de houtwal bij Niekerk.", "Hennie schrijft al jaren één gedicht over één houtwal; een merel is zijn redacteur en Tammo vindt het mooi voordat hij het hoorde.", "Hennie", "Een dorpsdichter schrijft over de houtwal en laat een merel de tweede regel schrappen.", {}),
  s('h7w-voortuin', 7, 'westerkwartier', "Keur met Wietske de voortuinen van Haren.", "Wietske geeft de heg van haar man al achtendertig jaar een negen, zodat hij nooit stopt met knippen; Tessa geeft een negen komma negen.", "Wietske", "In Haren keurt een commissie de voortuinen, en een negen is beter dan een tien.", {}),
  s('h7w-carnaval', 7, 'westerkwartier', "Wees adjudant van Prins Gosse op het zomercarnaval van Grijpskerk.", "Gosse viert carnaval in augustus, omdat het dan licht is; Tessa houdt de sleutel van het dorp omhoog en Tammo kijkt streng als lijfwacht.", "Gosse", "In Grijpskerk regeert een prins tot de zon ondergaat, en daarna doet hij de boekhouding.", {}),
  s('h7-toren', 7, 'hogeland', 'Lees bij de toren van Bedum de boete van de Commissie.', 'Jantina van het torencomité staat onder het bord: de scheve toren krijgt een boete voor afwijking van de loodlijn, getekend J. Terpstra.', 'Jantina', 'De Commissie van Jelle beboet zelfs een scheve toren, en het dorp tekent bezwaar.', {}),
  s("d7x-wassink", 7, "hogeland", "Ga naar de halte in Winsum, waar mevrouw Wassink wacht.", "Mevrouw Wassink moet voor zessen in Baflo zijn voor haar zus van negentig; de bus is te laat.", null, "Een goede dienst haalt het rooster in.", {}),
  s("d7x-wassinkrit", 7, "hogeland", "Rijd drie ritten op de lijn, op tijd naar Baflo.", "Speelblok: de lijndienst met een klok (bijbaan Lijndienst).", null, "Mevrouw Wassink is op tijd bij haar zus.", {}),
  s("d7x-megafoon", 7, "stad", "Ga naar de steiger aan de Diepenring en hoor Wiebe.", "Wiebe Hazenberg schreeuwt door zijn megafoon en struikelt op de natte steiger.", null, "Wiebe is een schipper met een megafoon en een heup die het niet eens is.", {}),
  s("d7x-koffie", 7, "stad", "Breng drie bezorgrondes en neem de koffiekan van Dries mee naar huis.", "Speelblok: bezorgen met een koffiekan op de stoel (bijbaan Bezorger).", null, "Dries kan weer koffie zetten.", {}),
  s("d7x-rooster", 7, "stad", "Maak met Annemarie een nieuw rooster voor de lijn.", "Tessa tekent een rooster en zet haar nummer als noodnummer onderaan.", null, "Een goed koppel op de lijn heeft een noodnummer.", {}),
  s("d7x-noodlijn", 7, "hogeland", "Rijd twee ritten volgens het nieuwe rooster.", "Speelblok: de eerste ritten van het rooster van Tessa (bijbaan Lijndienst).", null, "Het rooster klopt en niemand hoeft het noodnummer te bellen.", {}),
  s('N11', 7, 'hogeland', 'Bezorg een rondje bij Bedum.', 'Bezorgrit; Tammo levert een vat vet en een zak mosterd af zonder te weten waarvoor (zaadje 3).', null, 'Tessa maakt het rooster; de Commissie bepaalt ook de lijnen.', move),
  s('D3', 7, 'provincie', 'Loop met Jochem Luiken over perron 1 van Station Groningen.', 'De stationschef laat zien dat je een trein rijdt volgens de dienstregeling; Tessa gaat mee als conducteur. De diepte zit in de eindeloze modus.', 'Jochem Luiken', 'Met de trein bouw je een eigen dienst: eerst conducteur, dan de cabine.', { decision: 'rewrite', voice: 'silent', note: 'nieuw live (28-11, #1375): vervangt h7-trein' }),

  // ---- H8 Het water
  s('Z1', 8, 'stad', 'Neem op de steiger aan de Diepenring de rondvaartboot over van Wiebe Hazenberg.', 'De schipper struikelt over zijn eigen megafoon en ligt drie weken thuis (heup, geen leed in beeld); Noor, de gids-student, staat met veertig toeristen op de steiger. Tammo vaart, Tessa vertelt: twee op één dek is een bemanning. De pet blijft aan de haak, het logboek heeft een foto van twee jonge schippers. De rondvaart is de eerste klus van het vak Water.', 'Wiebe Hazenberg', 'Water is een eigen wereld: rondvaart in de stad, met Wiebe als schipper die wegvalt.', { decision: 'rewrite', voice: 'silent', unlocks: 'water', note: 'nieuw live (28-11, #1376): vervangt de plan-stap h8-wiebe; migratie via ADDED_STEPS' }),
  s("d8x-heup", 8, "stad", "Bezoek Wiebe op de bank aan de steiger.", "Wiebe zit met een kruk en een koelzakje en laat Tessa de megafoon proberen.", null, "Twee op één dek is een bemanning.", {}),
  s('Z2', 8, 'provincie', 'Ga naar de kade bij het Rustpunt en neem De Drie Zusters over van Lammert Veenstra.', 'Wiebes vriend Lammert gaat een week naar een bruiloft; De Drie Zusters brengt kisten voor Geesje in Warffum en zakken voor een boerderij in de buurt. Noorderspoor Water doet de papieren, Tammo vaart, Tessa plant. Het provinciespoor van de loopbaan.', 'Schipper Lammert', 'Binnenvaart is vracht door de hele provincie, met een schip dat een eigen naam heeft.', { decision: 'rewrite', voice: 'silent', unlocks: 'binnenvaart', note: 'nieuw live (28-11, #1376): vervangt de plan-stap h8-lammert' }),
  s("d8x-eerstevaart", 8, "provincie", "Ga naar de kade bij het Rustpunt voor de eerste vaart.", "Lammert Veenstra leert Tessa sturen: een binnenvaarder doet wat je een minuut geleden dacht.", null, "Een binnenvaarder is traag: denk eerst, draai dan.", {}),
  s("d8x-vaart", 8, "provincie", "Vaar twee vrachten door de sluis.", "Speelblok: twee tochten met De Drie Zusters (bijbaan Binnenvaart).", null, "Je leert sturen door te varen.", {}),
  s('Z3', 8, 'waddenkust', 'Wacht bij de sluis bij Zoutkamp op Dina.', 'Bij een sluis wacht je: dat is het spel. Dina zit in het sluiswachtershuisje; de loods van Lauwersoog roept op de marifoon en Jelle laat een mededeling omroepen over een verplicht rustpunt.', 'Dina', 'Sluizen en havens zijn plekken met een eigen tempo; een zeeschip komt later.', { decision: 'rewrite', voice: 'silent', note: 'nieuw live (28-11, #1376)' }),
  s("d8x-reitdiep", 8, "provincie", "Zoek vier herkenningspunten langs het Reitdiep.", "Verkennen van kerken, molens, bruggen en torens langs het water (herkenningspunten).", null, "Wie het water kent, vaart rustiger.", {}),
  s('K2', 8, 'stad', 'Ga in de ochtend naar de kade.', 'Jelle staat zelf op de kade met een klembord en weigert de aanlegplaats.', null, 'Water heeft een Commissie met een klembord.', move),
  s('h8-rubberboot', 8, 'waddenkust', 'Leer in Zoutkamp sturen in de rubberboot van Klaas.', 'Stuurboord en bakboord als vertrouwenstaak (hij houdt stuurboord, zij stuurt), Jelle weigert met een klembord de aanlegplaats en Klaas knoopt een rood-blauw touwtje om haar pols; een stuurles na de zandplaat van M11.', null, 'Water is er voor vracht en toerist, en Jelle heeft een klembord op de kade.', { note: 'nieuw live (28-11, #1376): staat in de live volgorde na K2 (de stuurles na de zandplaat van M11; scène in 09-script-h7h10.md)' }),
  s("d8x-touwtje", 8, "waddenkust", "Ga naar de sluis bij Zoutkamp, waar Dina wacht.", "Dina knoopt een rood-blauw touwtje om Tessa's pols (voorwerp 2).", null, "Rood is het schip, blauw is het water.", {}),

  // ---- H9 De lucht
  s('M12', 9, 'lucht', 'Vlieg mee met de traumaheli.', 'De lucht als eigen verhaalstuk.', 'Dijkstra', 'De lucht is er, met een heli die hulp brengt.', { ...rewrite, unlocks: 'heli' }),
  s('M15', 9, 'lucht', 'Vlieg laag over het graan voor Roelfien.', 'Roelfien is Oma\'s nicht; het meel is een recept-ingrediënt.', 'Roelfien', 'Roelfien is Oma\'s nicht.', move),
  s('L1', 9, 'westerkwartier', 'Leer meevaren met Gerlof Hamminga op de weide bij Eelde.', 'De ballonvaarder legt uit dat je een ballon niet stuurt: de brander kiest de hoogte, de wind de richting. Hij zoekt twee handen voor de brander.', 'Gerlof Hamminga', 'In een ballon kies je alleen hoe hoog; de wind doet de rest.', { decision: 'rewrite', voice: 'silent', note: 'nieuw live (28-11, #1377): vervangt de plan-stap h9-ballon (eerste helft)' }),
  s('L2', 9, 'oldambt', 'Stijg op in de ballon boven de Dollard.', 'Jelles ballon van Us Mem Snacks hangt in de verte en hij zwaait vanuit de mand; een schaap op de landingsplek maakt het eerste bijna van Tammo en Tessa stuk.', null, 'Jelle laat zich zien en zwaait; Tammo en Tessa landen zacht.', { decision: 'rewrite', voice: 'silent', note: 'nieuw live (28-11, #1377): vervangt de plan-stap h9-ballon (tweede helft)' }),

  // ---- Waddenkust en Lauwersmeer (29-11, #1381): de rand van het land, ruim, stil en zout; getij bepaalt de dag
  s('h9-pont', 9, 'waddenkust', "Praat met Hettie, de pontbaas, bij de veersteiger van Lauwersoog.", "Hettie behandelt hen als stamgast, ook de eerste keer; ze fluit alleen, het water bepaalt wanneer de boot vaart.", "Hettie", "Aan de kust bepaalt het getij de dag; de pontbaas van Lauwersoog fluit alleen.", {}),
  s('h9-kip', 9, 'waddenkust', "Loop met Hettie langs de vishaven van Lauwersoog naar de kip.", "Een kip bestuurt de haven: schepen lopen pas uit als zij een kant op kijkt, en het klopt altijd.", null, "In de haven van Lauwersoog beslist een kip wanneer de schepen uitlopen.", {}),
  s('h9-afslag', 9, 'waddenkust', "Breng een kist garnalen naar Bram bij de visafslag van Zoutkamp.", "Bram de afslager zegt alleen bedragen; elk bedrag betekent iets en Tessa vertaalt.", "Bram", "In Zoutkamp praat de afslager in bedragen en betekent elk bedrag iets.", {}),
  s('h9-zandbank', 9, 'waddenkust', "Loop langs de oever van het Lauwersmeer naar de zandbank die niet op de kaart staat.", "De zandbank zet zichzelf op de kaart; Dina en de loods melden dat hier gisteren nog water was.", null, "De zandbanken in het Lauwersmeer verschuiven; vaar altijd met de loods en Dina op de marifoon.", {}),
  s('h9-reddingspost', 9, 'waddenkust', "Praat met Menno bij de reddingspost aan het Lauwersmeer.", "Menno kent elke boei bij naam (Gerrit, Gerrit twee) en telt de meeuwen voor de traumaheli landt.", "Menno", "De reddingspost kent het water; de meeuwen zeggen of het veilig is.", {}),
  s('h9-wadgids', 9, 'waddenkust', "Praat met Sipke, de wadgids, bij de Petruskerk in Pieterburen.", "Sipke zegt bij elke zin volgens mij en heeft altijd gelijk; ze lopen een eindje het wad op met de eb mee.", "Sipke", "Op het wad ga je alleen met een gids, en de gids zegt volgens mij.", {}),
  s('h9-zeehonden', 9, 'waddenkust', "Kijk met Sipke naar de zeehonden bij de dijk van Pieterburen.", "Zeehonden liggen op de plaat, alleen kijken; Tammo houdt voor de zekerheid zijn handen in zijn zakken.", null, "Zeehonden aan de kust van Pieterburen: alleen kijken, niet aaien en niet roepen.", {}),
  s('h9-dijkgraaf', 9, 'waddenkust', "Loop met Egbert over de zeedijk bij Uithuizen.", "Egbert vertelt alles aan zijn schaap Truus, zijn adviseur; als zij niks zegt, ligt de dijk goed.", "Egbert", "De dijkgraaf van Uithuizen vertrouwt op zijn schaap Truus, en de dijk ligt er al vijfhonderd jaar.", {}),
  s('h9-veer', 9, 'waddenkust', "Ga op de kade van de Eemshaven zitten bij Hettie.", "Wachten op het veer is een vak: op het getij, op het veer en op de zon, in die volgorde.", null, "In de Eemshaven wacht je op het veer, en wachten is een vak.", {}),
  s('h9g-jutter', 9, 'waddenkust', "Breng bij Aukje in Noordpolderzijl de muts van Klaas op.", "Aukje geeft alles wat de zee terugbrengt een nummer; Klaas verliest zijn muts elke maand, met een knipoog, en haar boek heeft nog een lange lijst zonder eigenaar.", 'Aukje', "Aan de kust komt alles terug, en iemand houdt het bij.", {}),
  s('h9-vogelhut', 9, 'waddenkust', "Zit met Tessa in de vogelkijkhut bij Zoutkamp onder de sterren.", "De rustigste avond van het gebied: de Melkweg boven het Lauwersmeer, Tammo zegt negen keer mooi en Rikus zegt niks.", null, "Aan de rand van het land is het stil, en dat is genoeg.", {}),
  s('h9g-donker', 9, 'waddenkust', "Zit bij Okke aan de oever van het Lauwersmeer.", "Okke telt elke nacht het donker aan de sterren; hij vroeg een lamp drie zomers om uit te gaan, en hij ziet wat Tammo en Tessa nog niet zeggen.", 'Okke', "Aan het Lauwersmeer is het donker iets wat je telt.", {}),
  s("h9y-veer", 9, "waddenkust", "Vaar drie overtochten met het veer van Hettie.", "Het veer vaart als het water het toelaat; de vrijwilliger is ziek.", null, "Het veer vaart op het getij.", {}),
  s("h9y-loods", 9, "waddenkust", "Loods twee keer een kustvaarder bij Lauwersoog.", "Een zeeschip is niet wendbaar; rustig aan in de haven.", null, "Een zeeschip loodsen is rustig werk.", {}),
  s("h9y-strand", 9, "waddenkust", "Loop drie rondes als strandwacht aan de Dollard.", "Alleen kijken, ook als de zee anders wil.", null, "Een strandwacht kijkt en grijpt zelden in.", {}),
  s("h9y-eems", 9, "waddenkust", "Loods twee keer een zeeschip in de Eemshaven.", "Lammert wacht aan de kade terwijl zij werken.", null, "De Eemshaven is een echte haven met echte schepen.", {}),
  s("h9y-binnen", 9, "waddenkust", "Vaar twee keer door de sluis met een binnenvaarder.", "De schipper is ziek en het schip heeft een mening.", null, "Een binnenvaarder door de sluis vraagt geduld.", {}),
  s("h9y-rondvaart", 9, "stad", "Vaar drie rondvaarten met gasten.", "De gasten kunnen de zandbank niet zien, maar de rondvaart wel.", null, "Een rondvaart heeft een verhaal nodig.", {}),
  // ---- H10 De stad reageert
  s('J4', 10, 'veenkolonien', 'Ga op een dubbele date in Veendam.', 'Femke en Rikus; dubbele friet.', null, 'Rikus en Femke horen bij hen.', move),
  s('N9', 10, 'hogeland', 'Rij door de nacht over een dijk.', 'Rikus leent zijn oude busje; de volgende ochtend kijkt Wijkagent Bolhuis de andere kant op.', 'Tjeerd Bolhuis', 'De wijkagent kijkt de andere kant op.', move),
  s('A2', 10, 'stad', 'Rij de kermisrit in de stad.', 'De stadskermis.', null, 'De stad viert feest.', move),
  s('h10-lamp', 10, 'stad', 'Hang met Tessa een lamp op in de kale flat.', 'Het eerste wij-moment: Rikus op de radio (een duif vloog naar de verkeerde), Veldkamp ziet het licht, de foto uit de keuken van Beppe hangt naast het kaartje van de Kiezelweek.', null, 'De flat voelt voor het eerst als thuis.', { note: 'nieuw live (28-11, #1372 en #1385): staat in de live volgorde voor N12' }),
  s('N12', 10, 'stad', 'Lees de lijst op de koelkast: WIE KAN WAT.', 'De lege regel SAMEN.', null, 'Ze raakten vijf loopbanen en missen alleen iets samen.', move),
  s('J6', 10, 'westerkwartier', 'Bezoek Beppe aan de deur.', 'Beppe leeft nog: soep, de foto uit de Kiezelweek, hint 5.', null, 'Beppe is er altijd voor hen.', { decision: 'keep', voice: 'recorded', note: 'licht herschreven: Beppe leeft nog' }),
  s('h10-euroborg', 10, 'stad', 'Speel de openingswedstrijd in de Euroborg.', 'De stad kent hen; Hilbrand verslaat de wedstrijd, Tessa scoort twee keer en Jelle opent onder zijn eigen bord (Us Mem Snacks) naast het stadion een lint met een stempel (jelle-ontmoeting).', 'Hilbrand', 'De Euroborg is het hoogste niveau, en Jelle sponsort het.', { note: 'nieuw live (28-11, #1371): vervangt de plan-stap h10-euroborg; staat in de live volgorde na J6' }),
  s('h10-bestelling', 10, 'stad', 'Neem de eerste bestelling van Sander aan.', 'Sander plaatst een bestelling; de stad wint het stadsfeest.', null, 'De stad kent hen en de snackwagen komt dichterbij.', {}),

  // ---- H11 Het recept (live sinds 28-11, #1380: het recept, de eerste appjes van Mem en de inschrijving voor de Snackprijs, die van M03 hierheen kwam)
  s('M07', 11, 'stad', 'Haal al het vet van Grunn bij elkaar.', "Vet is een ingrediënt van Oma's recept.", null, 'Het recept heeft vijf ingrediënten uit hun eigen loopbanen.', move),
  s('M08', 11, 'stad', 'Haal het recept op bij Oma Trijntje.', 'Oma: Wat jullie de hele zomer droegen, is mijn recept.', null, 'Het recept is het hart van de snackwagen.', move),
  s('h11-mem', 11, 'stad', "Lees de eerste appjes van Mem op Tessa's telefoon.", 'Mem appt Tessa voor het eerst; Tessa verzwijgt het, geen ruzie.', 'Mem', 'Mem is Jelles oma en geen vijand.', {}),
  s('h11-inschrijving', 11, 'stad', 'Schrijf in voor de Snackprijs.', 'Jelle stempelt zelf hun inschrijving met een kleine zucht.', null, 'De Snackprijs nadert en Jelle zit achter het loket.', {}),
  s("h11y-plan", 11, "stad", "Ga naar Oma Trijntje aan de Noorderhaven.", "Oma legt het ingrediëntenplan uit: eieren, meel, zout, mosterd en vet, elk van een vriend; Jelle koopt alles op wat in een zak zit.", null, "Het recept komt van vijf ingrediënten van vijf vrienden.", {}),
  s("h11y-meel", 11, "oldambt", "Rij drie rondes balen voor het meel van Roelfien.", "Speelblok: hooibalen vervoeren zonder verlies (bijbaan Balenrit).", null, "Het meel van Roelfien is binnen.", {}),
  s("h11y-zout", 11, "waddenkust", "Vaar twee keer met het veer voor het zout van Klaas.", "Speelblok: op tijd overvaren en netjes aanleggen (bijbaan Veerdienst Lauwers).", null, "Het zout van Klaas is binnen.", {}),
  s("h11y-mosterd", 11, "westerkwartier", "Vaar twee keer met het binnenvaartschip voor de mosterd.", "Speelblok: een schip van kade naar kade brengen (bijbaan De Drie Zusters).", null, "Alle vijf de ingrediënten zijn binnen, de mosterd over water.", {}),
  s("h11y-proef", 11, "stad", "Ga naar Beppe voor de proefbak.", "Een blinde proeverij: Beppe, Oma en Geesje proeven vier schaaltjes eierballen.", null, "Oefenen tot je smaakt wat je bedoelt.", {}),
  s("h11y-koken", 11, "stad", "Werk twee rondes bij de robotkok in de oude tabaksfabriek.", "Speelblok: een robotkok door zijn recept leiden (bijbaan Robotkok Pannenkoek 3000).", null, "Een recept volgen is geen eierbal maken.", {}),
  s("h11y-serveren", 11, "stad", "Bedien drie rondes op het studentenfeest.", "Speelblok: de juiste drankjes schenken voor de gast ongeduldig wordt (bijbaan Bediening op het studentenfeest).", null, "De bediening telt mee bij de jury.", {}),
  s("h11y-jury", 11, "stad", "Ga naar het Loket voor de jurylijst.", "Mevrouw Hoving en een jurylid leggen uit wat de jury beoordeelt: smaak, korst, vulling, bediening, uitstraling.", null, "De jury van de Snackprijs geeft vijf cijfers.", {}),
  s("h11y-brief", 11, "stad", "Luister naar de omroeper op de Grote Markt.", "Hayo leest Jelles brief voor: bakken in de open lucht kost een vergunning, formulier veertien-B, drie stempels.", null, "Jelle blokkeert bakkers met vergunningen.", {}),
  s("h11y-vergunning", 11, "stad", "Help drie bezoekers bij het Loket.", "Speelblok: een bezoeker door formulier, wachtrij en stempel loodsen (bijbaan Het Loket).", null, "Wie het Loket kent, haalt zijn stempels.", {}),

  // ---- H12 De bal (live: de bal onder het doek, het plan bij Henk en de kraak, de slotmotor; de kraak zelf blijft zoals hij was)
  s('h12-hoving', 12, 'stad', 'Bezoek mevrouw Hoving in het museum.', 'De Gouden Eierbal staat in het museum; wie hem bewaart, tekent de uitslag, en zij gaat op reis.', 'Mevrouw Hoving', 'De Gouden Eierbal is te zien in het museum.', {}),
  s("h12y-bus", 12, "stad", "Rij drie ritten met de museumbus.", "Speelblok: een oude museumbus voorzichtig naar de tentoonstelling rijden (bijbaan Museumbus).", null, "De straten rond het museum zijn bekend.", {}),
  s('M04', 12, 'stad', 'Kijk van boven naar het museum.', "Kieken van boven: Bert is al bekend; de bal-lijn begint pas als je Oma's 1953 kent.", null, 'Het museum is van boven te bekijken.', move),
  s("h12y-bewaking", 12, "stad", "Ga naar de bewaker bij het museum.", "De bewaker zegt dat het alarm drie minuten na hem afgaat en dat hij dan koffie drinkt.", null, "Het alarm gaat drie minuten na de bewaker af.", {}),
  s('h12-henk', 12, 'stad', 'Bouw met Henk Pol het plan.', 'Henk bouwt het plan; Tammo houdt de ladder, Tessa de plattegrond.', 'Henk Pol', 'Het plan heeft een ladder en een plattegrond.', {}),
  s("h12y-omroep", 12, "stad", "Ga naar Garage Knalpot en luister naar de radio.", "Jelle belt in bij Nachtstreek en zegt dat de bal bij hem is; Henk wil de route oefenen.", null, "Jelle zegt op de radio dat hij de bal heeft.", {}),
  s("h12y-wolkenhal", 12, "stad", "Werk drie rondes bij de Wolkenhal.", "Speelblok: de toegang regelen bij een datahal met bewakers, dozen en een slagboom (bijbaan Wolkenhal Zernike).", null, "Je weet waar een bewaker naar kijkt.", {}),
  s("h12y-route", 12, "stad", "Rij drie taxiritten om de route te oefenen.", "Speelblok: klanten veilig en vlot door de stad rijden (bijbaan Grunn Taxi).", null, "De route van het museum naar Haren is bekend.", {}),
  s("h12y-oogtv", 12, "stad", "Rij drie rondes voor Radio Noordkust.", "Speelblok: een camerabus naar drie plekken rijden en live in beeld komen (bijbaan Radio Noordkust).", null, "Tammo en Tessa antwoorden Jelle op de radio.", {}),
  s('M06', 12, 'stad', 'Kraak het museum.', 'De vitrine is al leeg: Tige tank! - J.; Joost komt drie minuten te laat voor het alarm.', 'Joost Ensing', 'Jelle heeft de bal echt.', move),
  s('h16-oudwoude', 12, 'provincie', 'Neem afscheid van Beppe in Oudwoude.', "Beppe overlijdt in de nacht na de kraak (canon eigenaar 11-12); de begrafenis in Oudwoude is alleen een scène (geen speelbaar gebied); Tessa pakt zijn hand en hij laat niet los; na de aftiteling valt Jelles brief op de mat.", null, 'Houd elkaar vast.', { decision: 'rewrite', voice: 'silent', note: 'canon eigenaar 11-12: na M06 (was na het slot, 28-11, #1397); savemigratie via LEGACY_ANCHOR' }),

  // ---- H13 De provincie rond
  s('M11', 13, 'waddenkust', 'Achtervolg de skûtsje van de Friezen.', 'Geleend van de Friezen: de achtervolging past in de provincietour.', null, 'Jelle zit in een skûtsje.', move),
  s('M13', 13, 'oldambt', 'Zoek je weg door het containerlabyrint.', 'Lammert Visser en de haven.', 'Lammert Visser', 'In de haven telt elk papier.', keep),
  s('K3', 13, 'oldambt', 'Ga in de nacht naar het havenkantoor.', 'Handhaving in het havenkantoor.', null, 'De Commissie houdt de haven in de gaten.', keep),
  s('M14', 13, 'oldambt', 'Houd de deurwaarder tegen bij zonsopgang op de dijk.', 'Jelles papier in actie.', null, 'Jelles papier is een wapen.', keep),
  s('J2', 13, 'oldambt', 'Lever een envelop af in Appingedam.', 'Jelles papier.', null, 'Jelle koopt en betaalt met papier.', keep),
  s('h13y-balen', 13, 'oldambt', "Rij tien hooibalen voor Loonbedrijf Hooiland naar de wagen.", "Een bijbaan op de trekker in het Oldambt: twee ritten, de balen heel houden en wat benzinegeld verdienen.", null, "Een trekker rijdt rustig en betaalt voor de benzine.", {}),
  s('W2', 13, 'oldambt', 'Zoek het havenhuis voor later.', 'Een plek voor later in de haven.', null, 'Een havenhuis is een eigen plek.', keep),
  s('h13-bankje', 13, 'westerkwartier', "Drink thee op Beppe's bankje.", 'Na Oudwoude: thee uit haar pot, te sterk; Tammo weet nog wat ze zei: zeg het niet te laat. Licht, zonder drama.', null, 'Beppe wachtte op iets wat Tammo nog niet zei.', {}),
  s('T3', 13, 'oldambt', 'Neem de trein naar Winschoten.', 'Past bij de kermis.', null, 'Winschoten heeft een kermis.', move),
  s('h13y-kermis', 13, 'stad', "Draai de molen op de kermis drie ritten op het juiste moment.", "Een bijbaan als kermisexploitant: drie ritten voor Geerts tenten in Winschoten, op het juiste moment op de knop.", null, "Tammo en Tessa weten hoe een kermisattractie werkt.", {}),
  s('M16', 13, 'oldambt', 'Doe nog eentje dan op de kermis in Winschoten.', 'De kus in de botsauto wordt een bijna (de kermisexploitant stuurt hen eruit); Jelle haat hen niet maar bestudeert hen.', 'Geert', 'Jelle haat hen niet maar bestudeert hen.', rewrite),

  // ---- H14 Zuidwaarts
  s('M17', 14, 'veenkolonien', 'Open en dicht de elf bruggen voor Edzo.', 'De mosterd is een ingrediënt.', 'Edzo', 'Bruggen openen is een vak.', keep),
  s('h14y-brug', 14, 'oldambt', "Open en sluit de brug aan het Damsterdiep op het juiste moment.", "Edzo zei dat bruggen openen een vak is; een dienst als invaller aan het Damsterdiep laat dat zien.", null, "Bruggen openen is een vak, ook voor een invaller.", {}),
  s('M18', 14, 'westerwolde', "Zoek wie de camera's uitdraaide.", 'Het logboek; consistent met de kraak in H12.', null, 'Het logboek helpt hen.', keep),
  s('h14y-melk', 14, 'veenkolonien', "Haal de melk bij de boerderijen op voordat de tank te warm wordt.", "Een melkrit in de Veenkoloniën: twee ritten, de tank mag niet te warm worden.", null, "In de Veenkoloniën rijdt de melk mee voordat de bieten komen.", {}),
  s('J5', 14, 'veenkolonien', 'Haal de Escapade uit de wielklem in Stadskanaal.', 'Jelles papier in actie.', null, 'De Escapade zat in de klem.', keep),
  s('M19', 14, 'westerwolde', 'Rij mee met de stoomtrein voor de jury.', 'Stoomtrein als decor.', null, 'De jury is onderweg.', keep),
  s('h14-perron', 14, 'veenkolonien', 'Loop naar het perron in Veendam.', 'De stilte-beat: ze reizen elk een andere kant op en missen elkaar op één minuut; een kaartje van een koe, een raamgebaar, geen ruzie.', null, 'Ze missen elkaar maar praten er niet over.', {}),
  s('h14-kanaal', 14, 'veenkolonien', 'Ga naar het kanaalfeest bij de weegbrug in Stadskanaal.', 'Jurrien regelt het vervoer van de bieten in de Veenkoloniën en wijst de weg naar Ter Apel, waar Berend wacht.', 'Jurrien', 'In de Veenkoloniën draait alles om rechte kanalen en bieten.', {}),
  s('h14-terapel', 14, 'westerwolde', 'Ga naar het dorpsveld bij Ter Apel waar Berend de kanonnen heeft staan.', 'Gea beheert het veld; Berend heeft vijftien kartonnen kanonnen en een bus; ze gaan samen naar Bourtange.', 'Gea', 'Het Beleg wordt geoefend op een dorpsveld, met karton.', {}),
  s('T4', 14, 'westerwolde', 'Neem de bus naar Bourtange.', 'Tinus en Berend.', 'Tinus', 'Bourtange is de plek van het Beleg.', keep),
  s('M20', 14, 'westerwolde', 'Neem deel aan het Beleg van Bourtange.', 'Mem komt in beeld; de bal is terug; Jelle zegt: Ja, mem.', null, 'Mem is geen vijand.', keep),
  s('M21', 14, 'westerwolde', 'Haal de Escapade terug zonder ruzie.', 'Praktisch uit elkaar en de stilte wordt getoond op het perron.', null, 'Ze missen elkaar maar praten er niet over.', rewrite),

  // ---- H15 De wagen
  s('F1', 15, 'westerkwartier', 'Vind een wagen langs de weg.', 'De vondst; Tinus en zijn schuur.', null, 'Er staat een wagen.', keep),
  s('M22', 15, 'westerkwartier', 'Laat Henk het luik in de wagen bouwen.', "De naam Tam & Tes; Tammo pandt zijn opa's horloge bij Sjabbe.", null, 'De wagen heet Tam & Tes en is van hen.', keep),
  s("d15x-pand", 15, "stad", "Pand het horloge van Tammo's opa bij Sjabbe.", "Tammo betaalt het luik met zijn opa's horloge; Sjabbe legt het zes weken in de la.", null, "Het luik kost ook een horloge.", {}),
  s('h15-horloge', 15, 'stad', "Koop het horloge van Tammo's opa terug.", "Tessa koopt het horloge stiekem terug bij Sjabbe (voorwerp 4); het ligt later in zijn pet.", null, 'Tessa zorgt voor wat Tammo opofferde.', {}),
  s("h15y-geld", 15, "stad", "Serveer drie rondes op een studentenfeest voor het luik.", "Henk wil een deel van het luik contant.", null, "Het luik kost ook gewoon geld.", {}),
  s('h15-jas', 15, 'westerkwartier', "Haal Beppe's soeppan op bij Tante Aaltje.", 'Tante Aaltje ruimt het huis op en geeft Tammo de soeppan: hij komt op de plank boven het luik.', null, 'De pan van Beppe gaat mee in de wagen.', {}),
  s("h15y-stoelen", 15, "stad", "Verkoop drie rondes groenten voor de stoelen van Beppe.", "Beppe wil op het feest een stoel voor iedereen.", null, "Er komen stoelen voor iedereen.", {}),
  s('h15-brief', 15, 'stad', 'Lees de brief van de Commissie in de flat.', 'Jelle schrijft aan de heer en mevrouw Wierenga-Mulder: hij denkt dat ze getrouwd zijn; bezwaartermijn zes weken, helaas drie dagen.', null, 'Jelle denkt dat ze getrouwd zijn.', {}),
  s("d15x-tamtes", 15, "westerkwartier", "Ga naar de loods in Hoogkerk, waar Henk de naam schildert.", "Tam en Tes: Henk zegt niets en vraagt een koekje (de grap wordt nooit uitgelegd).", null, "De wagen heeft een naam.", {}),
  s("h15y-loket", 15, "stad", "Handel drie aanvragen af bij het Loket voor het bezwaar.", "De brief heeft een bezwaartermijn en een stempel.", null, "Een bezwaar loopt langs het Loket.", {}),
  s("h15y-zitting", 15, "stad", "Breng twee keer stukken naar de rechtbank.", "Voor het bezwaar moeten de stukken naar de zitting.", null, "Het bezwaar komt voor de rechtbank.", {}),
  s("h15y-uitnodigingen", 15, "stad", "Bezorg drie rondes uitnodigingen voor het feest.", "Alle uitnodigingen moeten vandaag rond.", null, "Iedereen is uitgenodigd.", {}),
  s("h15y-nachttaxi", 15, "stad", "Rij drie nachtritten met de taxi na het feest.", "Niemand mag rijden; iedereen komt veilig thuis.", null, "Het feest eindigt veilig.", {}),
  s('F2', 15, 'westerkwartier', 'Maak de eerste bak in de loods in Hoogkerk.', 'Alles uit de loopbanen komt terug.', null, 'De wagen is van hen; de standplaats nog niet.', keep),
  s("d15x-eerstebak", 15, "stad", "Bak drie klanten goudbruin achter het luik met Oma's beslag.", "Speelblok: bakken en uitserveren aan het luik (bijbaan Snackwagen).", null, "Alles uit de loopbanen komt terug in de eerste bak.", {}),
  s("d15x-proefdag", 15, "stad", "Bedien vier klanten achter het luik van de proefwagen.", "Speelblok: een proefdag met de wagen (bijbaan Snackwagen).", null, "Henk kijkt, en zegt niks.", {}),

  // ---- H16 Het Ontzet (de actie, het feest met Jelles ontknoping uit zijn eigen verordening, de stille scène, het afscheid; daarna de aftiteling)
  s('M23', 16, 'stad', 'Leid de colonne naar de stad.', 'Iedereen die ze hielpen komt terug met een voertuig of hulp.', null, 'Iedereen helpt mee.', keep),
  s('M24', 16, 'stad', "Haal de Friese vlag van d'Olle Grieze.", 'De Torenwachter meldt het voor de derde keer.', null, "Er hangt iets Fries aan d'Olle Grieze.", keep),
  s('h16y-suiker', 16, 'stad', "Rij de laatste bieten voor het feest naar Suikerhal Hoogkerk.", "De laatste bietenritten voor het feest van het Ontzet: twee ritten met de vrachtwagen naar de suikerhal.", null, "Het feest van het Ontzet heeft bieten en suiker nodig.", {}),
  s('M25', 16, 'stad', 'Doe de proefronde van het recept met alle vijf.', 'Het bod viel tegen; het recept wordt echt.', null, 'Het recept is compleet.', keep),
  s('h16y-school', 16, 'westerkwartier', "Breng de studenten met de studentenbus langs alle haltes naar het Ontzet.", "Twee studentenritten door het Westerkwartier: alle studenten willen bij het Ontzet staan.", null, "Ook de studenten komen naar het Ontzet.", {}),
  s('M26', 16, 'stad', 'Bevrijd de stad bij het Gronings Ontzet.', 'Jelles ontknoping via zijn eigen verordening, voorgelezen door Hoofdagent Wolthuis; Oma Trijntje erkent Mem hardop; het publiek roept om een kus en Tessa lacht het weg.', null, 'Mem en Oma Trijntje krijgen samen de standplaats; De Gerda komt op de kaart.', rewrite),
  s('F3', 16, 'stad', "Teken het recept bij Oma Trijntje.", "Oma Trijntje schrijft het recept van 1953 op en geeft het officieel door; de wagen wordt hun zaak; De Gerda op de kaart.", null, 'Tam & Tes is een zaak, met een recept op papier.', rewrite),
  s('F4', 16, 'stad', 'Sta achteraan in de rij.', 'Jelle in de rij; Mem: het gaat om de snacks, niet om winnen; hij stempelt hun vergunning zelf en blijft een eerlijke concurrent.', null, 'Jelle hoort erbij, aan de overkant.', rewrite),
  s('F5', 16, 'stad', 'Zit een avond voor twee aan de Noorderhaven.', 'De stille scène bij zonsondergang: de soeppan van Beppe in de wagen, het horloge in zijn pet, de handschoen terug, de vijf woorden, een korte kus; ze worden een stel.', null, 'Ze zijn een stel, en iedereen zag het al.', rewrite),
  s('h16-vrijdag', 16, 'stad', 'Doe het luik open op de Vismarkt.', 'De speelbare epiloog: een gewone zomerdag, de wagen draait en bekende gezichten komen langs; Jelle staat aan de overkant.', null, 'De wagen draait.', {}),
  s('h16-bankje', 16, 'westerkwartier', "Rij naar het laatste bankje bij Beppe's huis.", 'Tammo brengt Beppe twee eierballen op het laatste bankje van Grunn.', null, 'Beppe wist het al.', {}),
  s('E', 16, 'stad', 'Kijk naar de epiloog en de aftiteling.', 'De epiloog, de aftiteling met de cijfers van de speler en een korte muzikale finale; daarna loopt de wereld door.', null, 'Er is altijd nog iets te doen.', { decision: 'rewrite', voice: 'silent', note: 'de aftiteling rolt achter de epiloog (28-11)' }),

  // ---- Nazomer: vrije speeltijd na het slot
  s('M27', 'nazomer', 'stad', 'Pak in voor de verhuizing.', 'Vrije speeltijd; Willemien in Loppersum.', null, 'Het slot is geweest, er is nog genoeg te doen.', keep),
  s('M28', 'nazomer', 'stad', 'Bekijk de wisselwoning.', 'Vrije speeltijd.', null, 'Er is altijd nog iets te doen.', keep),
  s('M29', 'nazomer', 'stad', 'Kom terug op het podium.', 'Vrije speeltijd; podium-loopbaan.', null, 'Het podium wacht.', keep),
  s('T5', 'nazomer', 'westerwolde', 'Neem de weg naar Bourtange.', 'Het proefbeleg.', null, 'Het Beleg komt terug.', keep),
  s('M30', 'nazomer', 'westerwolde', 'Speel het proefbeleg.', 'Golf-loopbaan; het Beleg als feest.', null, 'Het Beleg is een feest.', keep),
  s('F6', 'nazomer', 'stad', 'Hang de kaart op het luik.', 'Endgame: de standplaatsenkaart.', null, 'De standplaatsenkaart groeit.', keep),
];

// De twintig loopbaandiensten van H6, H7, H8 en H10 (storysteps_loopbanen.js): elk blok achter de laatste stap van zijn hoofdstuk.
for (const blok of Object.values(PLAN_BLOKKEN)) {
  const last = STORY_STEPS.map((x) => x.ch).lastIndexOf(blok[0].ch);
  STORY_STEPS.splice(last + 1, 0, ...blok);
}

// Verhaaldiepte H5, H6 en H12 (29-11, storyarc_depth_h5h6h12.js): elk blok achter zijn ankerstap.
for (const [after, blok] of Object.entries(DIEPTE_PLAN)) STORY_STEPS.splice(STORY_STEPS.findIndex((x) => x.id === after) + 1, 0, ...blok);
// De verdieping van H10, H11, H16 en de loopbaan Lucht (storysteps_depth_city_air.js): elke stap achter zijn voorganger.
for (const { after, step } of DIEPTE_PLAN_CA) STORY_STEPS.splice(STORY_STEPS.findIndex((x) => x.id === after) + 1, 0, step);
// De stad Groningen (19-12, #1383, storyarc_nieuw.js STAD_STAPPEN): twee kan-stappen achter de Euroborg-avond.
STORY_STEPS.splice(STORY_STEPS.findIndex((x) => x.id === 'd10x-avond') + 1, 0,
  s('h10s-straatkrant', 10, 'stad', 'Laat je interviewen door Ria voor de Straatkrant in de Oosterparkwijk.', 'Ria maakt al dertig jaar de krant van haar straat, oplage zesendertig; ze vraagt hoe lang ze al samen zijn en schrijft "vrienden" met potlood.', 'Ria', 'In de Stad kent iedereen elkaar: het grootste dorp van het noorden.', {}),
  s('h10s-beiaard', 10, 'stad', 'Leg een verzoekje in het emmertje van Sieger aan de Martinitoren.', 'Sieger neemt verzoekjes aan via een emmertje; Tammo en Tessa leggen er elk een briefje in en hij speelt ze zo achter elkaar dat niemand hoort waar het ene ophoudt.', 'Sieger', 'De beiaardier speelt om twaalf uur wat de stad hem vraagt.', {}));

// The decision per bridge scene (storyarc_nieuw.js BRIDGES, section 6.3 of the bible): where it plays in the new line.
export const BRIDGE_PLAN = {
  O1: { decision: 'keep', ch: 1 },
  O2: { decision: 'rewrite', ch: 3 },
  O3: { decision: 'move', ch: 11 },
  O4: { decision: 'move', ch: 11 },
  O5: { decision: 'move', ch: 11 },
  O6: { decision: 'move', ch: 11 },
  O7: { decision: 'move', ch: 13 },
  O8: { decision: 'move', ch: 10 },
  O9: { decision: 'rewrite', ch: 14 },
  O10: { decision: 'move', ch: 16 },
  O11: { decision: 'move', ch: 16 },
  O12: { decision: 'keep', ch: 'nazomer' },
};

export const CHAPTER_KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 'nazomer'];
const chapterRank = (ch) => CHAPTER_KEYS.indexOf(ch);

export const STORY_STEP_BY_ID = new Map(STORY_STEPS.map((x) => [x.id, x]));
export const stepsOfChapter = (ch) => STORY_STEPS.filter((x) => x.ch === ch);
export const isNewStep = (x) => !x.decision;
export const chapterOf = (id) => (STORY_STEP_BY_ID.get(id) || {}).ch ?? null;
// Het hoofdstuk van een stap zoals de speler het ziet (V4c, kwaliteitsronde 0.70): "Hoofdstuk 7: De dienst", of "Nazomer"; '' als de stap geen hoofdstuk heeft.
// Vervangt de akte-titels op het scherm, die sinds de hoofdstuklijn door elkaar liepen.
export function chapterLabel(id) {
  const ch = chapterOf(id), c = CHAPTERS[ch];
  if (!c) return '';
  return ch === 'nazomer' ? c.title : `Hoofdstuk ${ch}: ${c.title}`;
}

// The next step of the plan after the ones done (a Set or an array of ids); null at the end.
export function nextPlanStep(done) {
  const have = (id) => (done instanceof Set ? done.has(id) : done.includes(id));
  return STORY_STEPS.find((x) => !have(x.id)) || null;
}

// What the cards show once step `id` is done: the goal of the next step (HUD marker), the diary (what happened so
// far, one line per step) and the recap (what the player knows now, without repeats).
export function stepCards(id) {
  const k = STORY_STEPS.findIndex((x) => x.id === id);
  if (k < 0) return null;
  const upto = STORY_STEPS.slice(0, k + 1);
  const next = STORY_STEPS[k + 1] || null;
  const recap = [...new Set(upto.map((x) => x.knows))];
  return { goal: next ? next.goal : '', diary: upto.map((x) => x.fn), recap, figures: upto.map((x) => x.figure).filter(Boolean), chapter: upto[upto.length - 1].ch };
}

export { chapterRank };

// Bouwt _qa/oordelen.json voor scripts/qa/hertest_rapport.mjs (niet in git).
import fs from 'node:fs';
const Q = 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/agent-ae18073f807d75715/_qa';
const M = (n) => ({ pad: `${Q}/hl-menu/jpg/${n}.jpg`, bijschrift: 'echt spel (nieuw spel, integratie-0.66): ' + n });
const K = (s) => ({ pad: `${Q}/uikritiek/${s}_1080p.jpg`, bijschrift: 'UI-kritiekharnas nu: ' + s });
const KV = (s) => ({ pad: `C:/Users/abuis/gde-ui-critic-22-11/${s}_1080p.jpg`, bijschrift: 'UI-kritiekharnas 22-11: ' + s, voor: true });
const A = (n) => ({ pad: `${Q}/hl-scenesA/jpg/h${n}.jpg`, bijschrift: 'hertestscene ' + n });
const B = (n) => ({ pad: `${Q}/hl-scenesB/jpg/h${n}.jpg`, bijschrift: 'hertestscene ' + n });
const SD = (n) => ({ pad: `${Q}/hl-sd/jpg/h${n}.jpg`, bijschrift: 'hertestscene 1280x720 ' + n });
const C = (n) => ({ pad: `${Q}/hl-scenesC/jpg/h${n}.jpg`, bijschrift: 'hertestscene ' + n });
const V = (n) => ({ pad: `C:/Users/abuis/gde-hertest-22-11/hertest-run/beelden/${n}.png`, bijschrift: 'hertest 22-11: ' + n, voor: true });
const L = (g, n) => ({ pad: `${Q}/hl-${g}/jpg/${n}.jpg`, bijschrift: 'hertestlijst: ' + n });
const CS = (n) => ({ pad: `${Q}/hl-cutscene/jpg/${n}.jpg`, bijschrift: 'cutscene-still ' + n });
const R = (n) => ({ pad: `${Q}/regressie/nieuw/${n}.png`, bijschrift: 'beeldregressie: ' + n });

const items = [];
const add = (issue, vraag, oordeel, reden, beelden = []) => items.push({ issue, vraag, oordeel, reden, beelden });
const zie = (issue, vraag, reden) => add(issue, vraag, 'niet-te-zien', reden, []);

// ---------- UI-kritiek en menu's ----------
add(1277, 'Instellingen > Geluid rustiger: geen stippellijst-zenderlijst, geen drie keer "Binnenkort", een gevulde voorbeeldkaart.', 'opgelost',
  'De voorbeeldkaart toont nu een beeld met ondertitel; "Binnenkort" en de stippellijst staan niet meer in beeld. De zenderlijst zelf staat lager in het scherm en is niet vastgelegd.', [M('1277-instellingen-geluid'), K('pauze-settings-sound'), KV('pauze-settings-sound')]);
add(1276, 'Schakelaar en waarde passen bij de tekst (Bloed en ledematen, "In de lucht").', 'opgelost',
  'Bloed en ledematen: de omschrijving zegt wat Aan en Uit doen; de minimapregel legt "In de lucht" uit. Het HUD-voorbeeldplaatje per stand (open volgens de comment) is er nog niet.', [M('1276-instellingen-spelregels'), M('1276-instellingen-interface')]);
add(1275, 'Instellingen > Moeilijkheid: geen tekstmuur, één keuze, rechte linkerrand.', 'opgelost',
  'Eén kiezer (Standaard) links en rechts een korte uitleg van drie niveaus in één regel elk; geen dubbele keuze meer zichtbaar.', [M('1275-instellingen-moeilijkheid'), KV('pauze-settings-moeilijkheid')]);
add(1270, 'Visboek: eigen pictogram per water, gestijlde kop "Per water", geen tekstmuur in het detail.', 'deels',
  'Elk water heeft nu een eigen pictogram. De kop "Per water" is nog kale kleine tekst en het detail rechts is nog een blok lopende tekst.', [K('pauze-visboek'), KV('pauze-visboek')]);
add(1269, 'Veroverd: geen "Alles wat meetelt is gedaan" bij nul voortgang, geen leeg kaartvlak.', 'opgelost',
  'Bij nul voortgang staat "Nog niets veroverd" met drie eerstvolgende taken; geen leeg kaartvlak. Het cijfer bij "Gebieden" staat in een vreemd zwart pilletje.', [M('1269-veroverd'), KV('pauze-veroverd')]);
add(1267, 'Activiteiten: "Zet als doel" niet op elke kaart én in het detail, vaste werkwoorden, geen debugregel.', 'niet',
  'Elke lijstkaart heeft nog "Zet als doel" + "Op de kaart" en het detail heeft dezelfde twee knoppen. Werkwoorden zijn wel gelijk getrokken.', [M('1267-activiteiten'), KV('pauze-todo')]);
add(1264, 'Loopbanen: geen dubbele kop, juiste iconen, tekst niet drie keer.', 'deels',
  'Nog steeds titel "Loopbanen" met daaronder "JE LOOPBAAN · NOG GEEN VAK GEKOZEN"; de uitleg over Klussen staat in de kop, de kaart en het blok eronder. Iconen per vak zien er logisch uit.', [M('1264-loopbanen'), A('999-b'), KV('pauze-loopbaan')]);
add(1259, 'Spel > Overzicht zonder "Stap 0 van 12", nullen en dubbele cijfers.', 'deels',
  'Nu "Stap 2 van 12" en "nog niets van 238/71" in plaats van 0 van. De tegels tonen nog "0/31 Missies klaar" en "0/38 Gevonden".', [M('1259-spel-overzicht'), KV('pauze-spel')]);
add(1254, 'Winkels: preview op maat van het ding, eigen miniatuur per ding.', 'deels',
  'Het preview-kader is nog een breed stippelvlak met een klein pistool; lijstminiaturen zijn nog het categorie-icoon (zoals de comment zegt).', [K('winkel-wapens'), KV('winkel-wapens'), K('winkel-voertuigen')]);
add(1253, 'Snackbar: "+8 gezondheid" één keer.', 'opgelost', 'De winst staat alleen nog in de gezondheidsbalk; geen losse regel "Gezondheid nu".', [K('winkel-snackbar'), KV('winkel-snackbar')]);
add(1252, 'Winkels: KAN IK KOPEN en de prijs niet drie tot vier keer.', 'opgelost', 'Geen KAN IK KOPEN-pil meer per rij; de prijs staat op de rij en op de knop, de kaartkop is de afdeling.', [K('winkel-kleding'), KV('winkel-kleding')]);
add(1251, 'Te koop: lege staat niet dubbelzinnig.', 'deels', 'Nu "Niets te koop in de buurt" met een zin; er is nog geen icoon en geen knop naar de kaartlaag Te koop.', [K('pauze-boerderij-tekoop'), KV('pauze-boerderij-tekoop')]);
add(1250, 'Bedrijven: sectie Snackwagen herhaalt het tabblad niet.', 'opgelost', 'Bedrijven verwijst in één zin naar het tabblad Snackwagen; geen tweede Koop-knop.', [K('pauze-boerderij-bedrijven'), KV('pauze-boerderij-bedrijven')]);
add(1249, 'Snackwagen: één regel uitleg, prijs één keer, plaatje per standplaats.', 'deels', 'Prijs staat niet meer dubbel (knop "Neem over" + "Op de kaart"). Nog twee alinea\'s uitleg en geen plaatje of minikaart per standplaats.', [K('pauze-boerderij-snack'), KV('pauze-boerderij-snack')]);
add(1246, 'Land en bedrijf > Overzicht: geen lappen uitleg bij lege secties, echte knoppen.', 'opgelost', 'Lege secties hebben één korte zin en een DS3-kop; tegels met nullen zijn weg. Lege staat heeft nog geen icoon met knop (open volgens de comment).', [K('pauze-boerderij-overzicht'), KV('pauze-boerderij-overzicht')]);
add(1243, 'Boerderij: niet twee tabrijen en vier kopniveaus voor de hoofdactie.', 'deels', 'De kop "Overzicht" is weg en de hoofdactie staat hoger, maar er zijn nog steeds twee tabrijen in verschillende stijl.', [K('pauze-boerderij-boerderij'), KV('pauze-boerderij-boerderij')]);
add(1233, 'Te koop-kaart: DS3-meter, kaartplaatje, drie kernregels.', 'niet-te-zien', 'Het harnas rendert deze kaart zonder opmaak (kale tabel); er is wel een meter bij Bodem. In het echte spel niet vastgelegd (perceel aanklikken op de kaart).', [K('kaart-tekoop'), KV('kaart-tekoop')]);
add(1230, 'Benchmarkkeuze: Nederlandse titel, groepskoppen, gelijke pillen.', 'opgelost', 'Titel "Prestatietest", groepskoppen ROUTE en LENGTE, gelijke pillen, één terugknop.', [K('benchmark-keuze'), KV('benchmark-keuze'), A('1173-a')]);
add(1227, 'Moeilijkheidskaart: Esc duidelijk, niveaus met beeld.', 'opgelost', 'Per niveau drie meters (tijd, politie, verkeer) met blokjes; de voetregel zegt "Standaard kiezen" bij Esc.', [K('moeilijkheid-kaart'), KV('moeilijkheid-kaart')]);
add(1226, 'Oude-saves-kaart: gevolg duidelijk, toets op beide knoppen.', 'opgelost', '"Je oude spel blijft bewaard" staat erbij en Nieuw spel heeft de toets N.', [K('legacy-save-kaart'), KV('legacy-save-kaart')]);
add(1219, 'Gebiedskaart: plaatje van de plek in plaats van een leeg stippelvierkant.', 'opgelost', 'Het zegel toont een plekicoon; in het echte spel ook ("Grunn").', [K('kaart-bigmoment-gebied'), KV('kaart-bigmoment-gebied'), A('996-gebied')]);
add(1218, 'Opgepakt-kaart: BOETE één keer, bedrag groot, stempel binnen het kader.', 'opgelost', 'Label "Staande gehouden", één keer "Boete" boven een groot bedrag, stempel binnen de kaart (harnas en echt spel).', [K('kaart-bigmoment-opgepakt'), KV('kaart-bigmoment-opgepakt'), A('996-opgepakt')]);
add(1217, 'Missie-eindkaart: missienaam als titel, label de uitkomst, beloning groot.', 'deels', 'In het spel: chip "Missie geslaagd", titel "Gelukt!", beloning en tijd gestaffeld eronder; titel nu in inkt op geel. Met een echte missie (missienaam als titel) niet vastgelegd: de scene roept de kaart zonder missie aan.', [A('1081-b'), A('996-geslaagd'), A('996-mislukt'), K('kaart-bigmoment')]);
add(1216, 'Reisdialogen: één component voor dezelfde keuze.', 'niet', 'Reisvraag (HUD-kaart) en kaartpopup "Reis erheen" zijn nog twee verschillende componenten (zoals de comment zegt).', [K('reis-vraag'), K('kaart-reispopup')]);
add(1210, 'Foutmelding: geen ontwikkelaarsdetails voor de speler.', 'opgelost', 'Korte zin, geen Details-knop, Kopieer foutrapport als gele hoofdactie.', [K('kaart-foutmelding'), KV('kaart-foutmelding')]);
add(1208, 'Opgepakt: boete niet drie keer.', 'opgelost', 'Zie #1218: boete staat één keer als label boven het bedrag.', [A('996-opgepakt')]);
add(1206, 'Eindkaart: chip en titel zeggen niet hetzelfde.', 'opgelost', 'In het spel: chip "Missie geslaagd", titel "Gelukt!" / "Nou, nait best." Het harnas (nepdata) toont nog "Missie geslaagd" + "Opdracht geslaagd".', [A('996-geslaagd'), A('996-mislukt'), K('kaart-bigmoment-mislukt')]);

// ---------- hertest-beeld (wereld) ----------
add(1203, 'Plein Bourtange: geen kale effen grasvlakken, geen boomkruin die het halve beeld vult.', 'niet', 'Zelfde beeld als 22-11: grote egaal groene vlakken, boomkruinen in de bovenhelft, gele looplijn over het gras.', [B('953-a'), V('953_a_1')]);
add(1192, 'Onderkant viaduct/brug niet egaal donker; landhoofd niet kaal grijs.', 'niet', 'Rijksweg-brug: de bovenhelft van het beeld is nog een egaal donker vlak en de wand rechts een kaal grijs blok, gelijk aan 22-11.', [B('919-schuin'), B('919-onder'), V('919_schuin_3')]);
add(919, 'Bruggen niet transparant.', 'opgelost', 'Het brugdek en de wand bij de Rijksweg zijn dicht (niet doorzichtig). Andere bruggen niet bekeken.', [B('919-dek'), B('919-schuin')]);
add(917, 'Geen z-fighting op gebouwen.', 'niet-te-zien', 'Flikkeren zie je niet op een stilstaand beeld; op de twee beelden is geen z-fighting te zien. Vraagt een video of zfight_meting.', [B('917-a'), B('917-b')]);
add(1195, 'Duiven: geen blokkerig model met rooster, niet plat in de straatstenen.', 'deels', 'Het rooster op de rug is weg en het model is gladder. Duiven zijn groot (kniehoogte) en er ligt nog een duif plat op de stenen naast Tessa.', [L('wereld','1195-duiven-dichtbij'), B('917-a'), V('917_a_1')]);

// ---------- menu, HUD, kaart (scenes A en echte menu's) ----------
add(1200, 'Instellingen: ruimere tabbalk zonder focusrand, leesbare beschrijving, Hulp-kop met ruimte.', 'deels', 'De tien tabbladen staan nog krap en klein op één regel; beschrijvingen zijn goed leesbaar. De Hulp-kop (Besturing > Hulp) is niet vastgelegd.', [M('1200-instellingen-beeld'), M('1075-besturing-toetsen')]);
add(1268, 'Cheats: geen debug-item, geen lege koppen, niet vier keer "CHEATS".', 'deels', 'In het harnas: één kop "Cheats", geen debug-item, maar de koppen ACTIES en CHEATS staan leeg boven één regel "Nog 35 op slot". In het echte nieuwe spel opent het tabblad niet (nog niet vrijgespeeld; het beeld toont Instellingen).', [K('pauze-streken'), KV('pauze-streken'), M('1268-cheats')]);
add(1258, 'Winkels en pauzemenu: één soort toetsbalk, geen 12 px-hint in de knop.', 'deels', 'De toetsbalk van de winkels gebruikt nu dezelfde toetsplaatjes als het pauzemenu. De kleine hint "om te kopen" staat nog in de gele knop.', [K('winkel-wapens'), KV('winkel-wapens')]);
add(1237, 'Winkel-kleding: niet de hele pop als preview, eigen icoon per stuk.', 'deels', 'De preview toont nu de losse stukken naast het personage. De lijsticonen zijn nog overal hetzelfde shirt.', [K('winkel-kleding'), KV('winkel-kleding')]);
add(1228, 'Kaarten gecentreerd in plaats van onderaan het scherm.', 'niet', 'De startkeuze ("Hoe wil je spelen?"), de afsluitvraag en de moeilijkheidskaart staan nog in de onderste helft van het scherm.', [A('1064-c'), A('1064-d'), K('moeilijkheid-kaart')]);
add(1225, 'Toestemmingskaarten: geen standaard checkbox, wel toetsplaatjes.', 'deels', 'De naamkaart van Samen spelen heeft nu een schakelaar en een toets op Doorgaan; de kaart "Mag het spel online verbinden?" heeft nog een gewone checkbox en geen toetsplaatjes.', [K('toestemming-samen'), K('online-start'), A('1001-a')]);
add(1207, 'Eindkaart: titel noemt de missie.', 'niet-te-zien', 'De hertestscene roept de kaart zonder missie aan (titel "Gelukt!"); een echte missie afronden is niet vastgelegd.', [A('996-geslaagd')]);
add(1010, 'Escape-menu: UX per tabblad beter.', 'opgelost', 'Alle tabbladen staan in DS3 met kop, subtabs en toetsbalk; de punten per tab staan bij de losse UI-kritiekissues (#1259, #1264, #1267 deels open).', [M('1259-spel-overzicht'), M('1122-verhaal'), M('1147-spullen'), M('1269-veroverd')]);
add(1064, 'Alle UI via Designsysteem 3.', 'opgelost', 'Pauzemenu, instellingen, startkeuze en afsluitvraag staan in de zeefdrukstijl. Minigame-HUD (golf, farming) niet vastgelegd: het harnas rendert die zonder opmaak.', [A('1064-a'), A('1064-b'), A('1064-c'), A('1064-d')]);
add(999, 'Winkels, missies, loopbanen en andere v2-schermen in DS3.', 'opgelost', 'Spel, Loopbanen en de winkels zijn zeefdruk; de inhoudelijke punten staan bij #1252-#1264.', [A('999-a'), A('999-b'), K('winkel-snackbar')]);
add(1013, 'Boerderij- en Spullen-schermen visueel verfijnd.', 'deels', 'Spullen en Garage zien er verzorgd uit. Land en bedrijf opent in een nieuw spel niet (nog op slot; de scene gaf een fout) en is alleen in het harnas gezien, met nog twee tabrijen.', [M('1147-spullen'), M('1013-garage'), K('pauze-boerderij-boerderij')]);
add(1147, 'Spullen: galerij van 3D-plaatjes en een compact detail.', 'opgelost', 'Raster met 3D-renders per ding (net als de Garage) en een compact detail rechts.', [M('1147-spullen'), A('1147-a')]);
add(1086, 'Spullen: een 3D-model bij elk ding.', 'opgelost', 'Elk ding in Spullen heeft een 3D-render in het raster en in het detail.', [A('1147-a')]);
add(1122, 'Aanwijzingen weg uit het pauzemenu, recapkaart "Waar waren we?".', 'deels', 'Verhaal > Opdrachten heeft een blok "Waar je nu bent" en onderaan "Waar het om draait"; geen Aanwijzingen-tab. De recapkaart bij het laden is niet vastgelegd.', [M('1122-verhaal'), A('1122-a')]);
add(1001, 'Samen spelen-schermen in DS3.', 'deels', 'De naamkaart voor Samen spelen is DS3. De spelerslijst, Meedoen? J/N en de hostwissel vragen een tweede venster en zijn niet vastgelegd.', [A('1001-a')]);
add(1002, 'Laad- en bootscherm in DS3.', 'opgelost', 'Laadscherm in papier en inkt met logo, render van de bestemming, één doorlopende balk en een statusregel in woorden.', [A('1002-a')]);
add(1173, 'Benchmark: nieuwe keuze en rapportkaart in beeld.', 'deels', 'De keuzekaart (Prestatietest) is in orde. De rapportkaart komt pas na een echte meting en is niet vastgelegd.', [A('1173-a')]);
add(1177, 'Kaart: niet te veel restaurants op zoom 6 in het centrum.', 'opgelost', 'In het centrum staan een handvol iconen met ruimte ertussen; geen overspoeling.', [A('1177-a')]);
add(990, 'Kaartontdekking werkt en is visueler.', 'deels', 'De kaart toont de teller "0 van 8 streken ontdekt" en een gearceerde onontdekte rand. Het onthullen zelf zie je niet op een stilstaand beeld.', [A('990-a')]);
add(995, 'HUD verschijnt bij behoefte, minimap en wanted.', 'opgelost', 'Rustige HUD te voet (minimap, doel, plaats); bij gezocht verschijnen "Pas op!" en de sterren op de minimap.', [A('995-a'), A('995-b')]);
add(1081, 'Eindkaart met gestaffelde animatie en geluid.', 'deels', 'Twee momenten laten zien dat titel, regel en beloning/tijd na elkaar binnenkomen. Het geluid is niet beoordeeld.', [A('1081-a'), A('1081-b')]);
add(1164, 'Interieurs: binnen-ambience en kaartlaag Betreedbaar.', 'niet-te-zien', 'De kaart staat open maar een laag Betreedbaar is op dit beeld niet te herkennen; geluid niet beoordeeld.', [A('1164-a')]);
add(1102, 'Bezit: tak Bedrijven.', 'niet-te-zien', 'Land en bedrijf is in een nieuw spel nog op slot (de scene gaf "sectionOf is not a function"); alleen het harnasbeeld.', [K('pauze-boerderij-bedrijven')]);
add(1099, 'Menu Bezit (Land en bedrijf), start na akte 1.', 'niet-te-zien', 'In een nieuw spel is het tabblad (terecht) op slot; de schermen zelf staan in het harnas (#1243-#1251).', [K('pauze-boerderij-overzicht')]);
add(1098, 'Kaartlaag "Te koop", perceelkaart en kopen.', 'niet-te-zien', 'Perceelkaart alleen in het harnas en daar zonder opmaak; de kaartlaag zelf niet vastgelegd.', [K('kaart-tekoop')]);
add(1110, 'Voetbal-scherm onder Loopbanen en de start.', 'deels', 'Het Voetbal-scherm staat er, maar de toast van Tessa ligt over de kop "Sponsors uit seizoen" (rode tekst half zichtbaar eronder).', [A('1110-a'), A('1110-b')]);
add(1115, 'Voetbal: wereld, beeld en geluid (shirts, publiek, fluit).', 'deels', 'Wedstrijd in de Euroborg met shirts in twee kleuren, vlaggen langs het veld en HUD; publiek en geluid niet te beoordelen op dit beeld.', [A('1110-b')]);
add(1117, 'Voetbalvelden uit de kaart en lokale clubs.', 'niet-te-zien', 'Op dit kaartbeeld zijn geen voetbalvelden te herkennen.', [A('1117-a')]);

// ---------- wereld (scenes B) ----------
add(1197, 'Zebrapaden en wegmarkering zonder gaten en vlekken.', 'niet', 'Kruising Hoornweg (Marum): de zebrastrepen hebben nog rafelige, gestippelde randen en gaten, net als op 22-11. Het wegdek zelf is rustiger.', [B('1077-a'), B('1030-a'), V('1030_a_1')]);
add(1193, 'Usquert: geen kaal bruin grondvlak met banding, geen kale gevels.', 'deels', 'Het bruine grondvlak met strepen is nu gras en de gevels in het midden hebben ramen. De kerkgevel links is nog egaal rood met zwarte bogen.', [B('1057-a'), V('1057_a_3')]);
add(1030, 'Parkkit in de streek zet geen bomen en heggen op het wegdek.', 'opgelost', 'Op de hertestplek (Marum) staan geen bomen of heggen op de weg. Andere streekparken niet bekeken.', [B('1030-a'), B('1030-b'), V('1030_a_1')]);
add(1007, 'Weg en fietspad rond de auto verdwijnen niet.', 'opgelost', 'In de auto in de stad en op de Rijksweg is het wegdek rond het voertuig gewoon te zien.', [B('1007-a'), B('1007-b')]);
add(943, 'First person: handen en wapens zichtbaar bij vechten.', 'opgelost', 'In de eerste persoon staan beide vuisten in beeld (nog blokkerig).', [B('943-a'), B('1076-a')]);
add(1076, 'Nepinterieurs in de ramen houden hun perspectief op afstand (eerste persoon).', 'niet-te-zien', 'In de eerste persoon tonen de ramen van de gevel alleen donker glas; een nepinterieur is op deze beelden niet te herkennen, dus perspectief niet te beoordelen.', [B('1076-a'), B('1076-c'), B('1076-d')]);
add(1080, 'Heli-pad boven de gebouwen.', 'niet-te-zien', 'De scene toont alleen de straat; een heli-route is niet in beeld gekomen.', [B('1080-a')]);
add(1083, 'Boten alleen op logische plekken.', 'niet-te-zien', 'Kaartbeeld van het Westerkwartier; boten zijn er niet op te zien.', [B('1083-a')]);
add(981, 'Voetballen in de Euroborg.', 'deels', 'Voetbal-scherm werkt, maar de toast van Tessa ligt over de kop eronder (zie #1110).', [B('981-a'), A('1110-b')]);
add(1152, 'Voetgangers en winkeliers op rolpools.', 'niet-te-zien', 'Voetgangers staan te ver weg om kleding per rol te beoordelen.', [B('1152-a')]);
add(1156, 'De kapper als pakket.', 'niet-te-zien', 'De scene opende het Pashokje (outfits bewaren), niet de kapper. Opvallend: vijf gelijke regels "Bewaar als Stadjer classic / Een lege plek" en twee rijen tabbladen.', [B('1156-a')]);

// ---------- hertestlijst (wereld, reis) ----------
const W = (n) => L('wereld', n);
add(1202, 'Dichte mist: de Martinitoren blijft herkenbaar.', 'opgelost', 'Met mist 0,9 staat de Martinitoren op 350 m en 140 m als duidelijk silhouet in beeld; de stad vervaagt pas verderop.', [W('1202-mist-ver'), W('1202-mist-dichtbij'), V('1080_a_1')]);
add(1189, '"Fluit een duif" niet onder doelbalk of missiekaart; duif-cirkel niet in een voertuig.', 'deels', 'In de auto bij de duivenplek is de blauwe cirkel weg. Te voet staat "Fluit een duif" los van de doelbalk, maar op 1280x720 met gezocht raakt de prompt "Duiven, loop erheen" de onderrand van de doelkaart. Kleinigheid: bij de Vismarkt valt het taxibordje over de duivencirkel.', [W('1189-te-voet-bij-duivenplek'), W('1189-in-auto-bij-duivenplek'), A('995-a'), SD('1079-b')]);
add(1198, 'Spraakbubbels overlappen de nieuwskaart niet, niet afgesneden, bij het hoofd.', 'niet-te-zien', 'Er liep op het moment van de foto geen voetganger binnen 25 m, dus er stond geen bubbel in beeld; de nieuwskaart zelf staat netjes linksboven.', [W('1198-bubbels-en-nieuwskaart')]);
add(1181, 'Wereld levend: evenementen per kalenderdag (markt op de Vismarkt).', 'deels', 'Op vrijdag 14 augustus om 11 uur staan er marktkramen op de Vismarkt. De rest van de epic (dierenleven, artiesten) is niet vastgelegd.', [W('1181-vismarkt-boven'), W('1181-speler')]);
add(1175, 'HUD-ronde: snelheidsmeter, doelbalk met werkwoord, wanted-sterren op de minimap.', 'opgelost', 'Rijdend: snelheidsmeter rechtsonder, doelbalk "Ontsnap aan de politie" met afstand, sterren op de minimap. (Het neergezette busje reed tegen een gevel.)', [W('1175-hud-rijden'), W('1175-hud-te-voet')]);
add(882, 'Taxi: tijdens de rit is de taxi te zien.', 'opgelost', 'Echte rit vanuit de cabine met taximeter, daarna een tijdsprong "Een kwartier later".', [W('882-taxirit-3s'), W('882-taxirit-7s'), W('882-taxirit-11s')]);
add(926, 'Treinreis toont trein en omgeving.', 'opgelost', 'Beeld vanuit de trein met ramen en de stad buiten; daarna een overgang naar de aankomst.', [W('926-treinrit-4s'), W('926-treinrit-9s'), W('926-treinrit-14s')]);
add(1019, 'Taxi als reisoptie verschijnt altijd.', 'opgelost', 'Gemeten (geen beeld): taxi staat erbij op 150 m, 400 m en 2 km; trein en bus pas vanaf 2 km.', []);
add(1020, 'De taxi rijdt niet door een gebouw.', 'niet-te-zien', 'Op de drie ritbeelden rijdt de taxi op straat; door een gebouw rijden zie je pas in de hele rit.', [W('882-taxirit-7s')]);
add(1291, 'Vloeiende dag-nachtovergang en eigen lucht voor Waddenkust, Lauwersmeer en Veenkoloniën.', 'deels', 'Om 21 uur verschilt de nevel per streek duidelijk (paarse mist aan de Waddenkust, helder bij Lauwersoog, nevel in Stadskanaal); de luchtkleur zelf is overal hetzelfde roze. Vloeiend is alleen in beweging te zien.', [W('1291-waddenkust-avond'), W('1291-lauwersmeer-avond'), W('1291-veenkolonien-avond'), W('1291-stad-avond')]);

// ---------- 1280x720 ----------
add(1079, 'Locatiekaart naast de minimap staat onderin en gaat alleen omhoog als er iets onder komt; politiechip zonder 0/5.', 'opgelost', 'Op 1280x720 staat "Binnenstad" onderin naast de minimap, met en zonder gezocht; bij gezocht staan er sterren op de minimap zonder 0/5, zonder gezocht geen chip.', [SD('1079-a'), SD('1079-b'), V('1079_b_2')]);
add(1141, 'Minimap en kaart draaien mee als je iets anders bestuurt (duif).', 'opgelost', 'In de duivenmodus wijst het driehoekje op de minimap mee met de duif en de kaart draait mee tussen de twee beelden (na een draai naar links).', [SD('1141-a'), SD('1141-b')]);
add(1075, 'Toetsplaatjes en tekst: zelfde maat en uitlijning.', 'opgelost', 'In de toetsbalken, de instellingen en de HUD staan de toetsplaatjes op tekstgrootte in de regel. De openingshint is niet vastgelegd.', [SD('1075-a'), SD('1075-b'), M('1075-besturing-toetsen')]);
add(952, 'Politie op de minimap zonder onduidelijke cijfers.', 'opgelost', 'Sterren boven de minimap en politie als schildje op de kaart; geen losse cijfers.', [SD('952-a')]);
add(1053, 'Duivenmodus: HUD-kaarten, naamplaten en toetsuitleg overlappen niet.', 'opgelost', 'Op 1280x720 liggen duivenmelker-kaart, routekaart, prestatietoast, minimap en toetsuitleg los van elkaar.', [SD('1053-a'), SD('1141-a')]);

// ---------- cutscenes ----------
add(1144, 'Cutscenes: de spreker is in beeld tijdens zijn regel (M04.outro, M05.intro, M06.0, M14.intro, M14.outro).', 'deels', 'Eén still per shot van elke genoemde scène, opgebouwd op de Grote Markt. De scènes zijn sinds de lintvondst opnieuw geknipt (andere tijden). In M05 en M14 staan de sprekers meestal in beeld; in M04.outro shot 11 vult een romp zonder hoofd het beeld. Nieuw: het bord "Fietsroute" staat in meerdere shots in spiegelschrift (van achteren gezien). Zonder ondertitel per still is niet zeker wie op dat moment spreekt.', [CS('M04.outro-shot11-t42.3'), CS('M14.outro-shot08-t26.1'), CS('M14.outro-shot09-t28.6')]);
add(1145, 'Cutscenes: wie praat staat ook in de scène (M15.outro, M19.intro, M23.intro, M26.intro).', 'niet-te-zien', 'Stills van de vier scènes zijn gemaakt, maar Jelle, Douwe en Tinus zijn op de stills niet als persoon te herkennen en de stills hebben geen ondertitel; dit vraagt het afspelen met stem of de linter.', [CS('M15.outro-shot00-t0.2'), CS('M19.intro-shot08-t29.5'), CS('M23.intro-shot03-t13.0'), CS('M26.intro-shot11-t42.8')]);

// ---------- opening ----------
add(1171, 'Opening: filmstaging volgens het openingsscript.', 'deels', 'De opening is nieuw (titelkaart met slogan, radio in het raam met ondertitel). Maar op 3,5 s staat er een leeg grijs-groen beeld zonder onderwerp; dat lijkt een shot waarvan de wereld of het decor nog niet geladen is.', [C('1171-a'), C('1171-b'), C('1171-c'), R('filmpje-opening-a'), V('1171_a_1')]);
add(1201, 'Cinematic met auto en trekker: de auto zweeft niet door te kleine wielen.', 'niet-te-zien', 'Het shot met de zwarte auto en de groene trekker komt in de nieuwe opening niet meer voor op de vaste momenten (3,5, 9 en 16 s); de voertuigmodellen zijn daar dus niet te beoordelen.', [V('1171_c_3'), C('1171-c')]);
add(1185, 'Spawn binnen in de woning (Paddepoel-flat).', 'niet-te-zien', 'Spawnen bij laden van een save thuis is niet vastgelegd; de beeldregressie toont het appartementsgebouw alleen van buiten.', [R('appartement')]);

// ---------- niet in beeld te beoordelen ----------
zie(1299, 'Restlijst van de fable-ronde 22-11 (verzamelissue).', 'Verzamelissue zonder eigen beeld; de losse punten staan in de deelissues.');
zie(1298, 'Tests die echt gedrag toetsen.', 'Gaat over tests, niet over beeld.');
zie(1297, 'Omgezette toets met Ctrl en tikstand rennen.', 'Invoergedrag; vraagt spelen met toetsenbord, geen beeld.');
zie(1296, 'Regels van geld, winkels, gezocht en politie.', 'Spelregels; geen beeld.');
zie(1295, 'Opslag en migratie (gezondheid, missionModes).', 'Opslaglogica; geen beeld.');
zie(1294, 'Missielogica (achtervolgd voertuig, hervatpunt).', 'Missielogica; vraagt een mislukte missie, niet vastgelegd.');
zie(1293, 'Netcode Samen spelen.', 'Vraagt twee vensters en een wegvallende gast.');
zie(1292, 'Wat er achter het laadscherm gebeurt.', 'Gedrag en volgorde; het laadscherm zelf staat bij #1002.');
zie(1290, 'Gewicht te voet, vaste hand, raakbevestiging.', 'Gevoel en animatie in beweging.');
zie(1289, 'Straat reageert op toeter en rijgedrag.', 'Gedrag in beweging.');
zie(1288, 'Analoog gas en rem op de controller.', 'Vraagt een controller.');
zie(1287, 'Verspild werk per beeld.', 'Prestatie, geen beeld.');
zie(1286, 'Bijbanen game feel (tempobonus, reeks, eindbord).', 'Vraagt een gespeelde bijbaan.');
zie(1285, 'Kogeltreffer en gast op hoogte.', 'Spellogica; geen beeld.');
zie(1184, 'Deterministische plaatsing van winkels en horeca.', 'Data en prestatie.');
zie(1162, 'Interieurs: soorten.', 'Een pand binnengaan is niet vastgelegd.');
zie(1161, 'Interieurs: verticale slice.', 'Een pand binnengaan is niet vastgelegd.');
zie(1150, 'Epic Interieurs.', 'Een pand binnengaan is niet vastgelegd.');
zie(1160, 'Samen spelen: berovingen per speler.', 'Vraagt twee vensters.');
zie(1159, 'Samen spelen: ping op kaartpunt en waypoint delen.', 'Vraagt twee vensters.');
zie(1157, 'Voetbalcarrière gekoppeld aan het net.', 'Vraagt twee vensters.');
zie(1153, 'Outfit-wissel naar medespelers.', 'Vraagt twee vensters.');
zie(1155, 'Epic Autotuning.', 'De tuningwerkplaats is niet vastgelegd.');
zie(1154, 'Snelwisseltoets outfits en pashokje in de auto.', 'Vraagt twee outfits en een toetsdruk; niet vastgelegd.');
zie(1151, 'Epic Kleding.', 'Alleen de kledingwinkel in het harnas (zie #1237).');
zie(1146, 'Cutscenes: 216 linter-vondsten.', 'Te veel scènes voor deze ronde; zie de cutscenebeelden bij #1144/#1145.');
zie(1139, 'Verhaal: Jelle als eindbaas.', 'Vraagt late akten; niet vastgelegd.');
zie(1138, 'Regie in de sleutelscenes.', 'Zie de cutscenebeelden bij #1144 als die er zijn; emotie en ritme zie je alleen in beweging.');
zie(1134, 'Dialoogvorm met overlap en stilte.', 'Geluid en timing.');
zie(1128, 'Verhaal akte 4.', 'Vraagt de akte te spelen.');
zie(1127, 'Verhaal akte 3.', 'Vraagt de akte te spelen.');
zie(1126, 'Verhaal akte 2.', 'Vraagt de akte te spelen.');
zie(1124, 'Verhaal akte 1: het motief in de opening.', 'Verhaal en tekst; de opening staat bij #1171.');
zie(1101, 'Bezit: percelen, personeel, vee.', 'In een nieuw spel op slot.');
zie(1084, 'Witte ruis.', 'Geluid.');
zie(1021, 'Audio-glitches.', 'Geluid.');
zie(1070, 'Muziek op 128 kbps.', 'Geluid.');
zie(1073, 'Mislukte lading laat de wereld niet half geladen.', 'Vraagt een kapotte save.');
zie(1061, 'Samen spelen in echte vensters.', 'Vraagt de testbank met vier vensters.');
zie(1052, 'Opwarmfase stad.', 'Prestatiemeting.');
zie(1046, 'Stilstand bij spel starten.', 'Prestatiemeting.');
zie(1040, 'Geheugen.', 'Prestatiemeting.');
zie(1039, 'Drawcalls en frametijd.', 'Prestatiemeting.');
zie(1015, 'Benchmark op sterke AMD-pc.', 'Alleen op de pc van de melder.');
zie(1008, 'Lag bij laden in de stad.', 'Prestatiemeting.');
zie(804, 'Frametijd-staart.', 'Prestatiemeting.');
zie(1049, 'AI-auto\'s snijden hoeken.', 'Gedrag in beweging; vraagt verkeer_wereld_test of video.');
zie(1047, 'AI-auto\'s langs gevels en naar de sloot.', 'Gedrag in beweging.');
zie(1027, 'Fatbike-route.', 'Vraagt de missiestap.');
zie(1023, 'Meerijden op een rijdende NPC-auto.', 'Gedrag in beweging.');
zie(1018, 'Fiets uit stalling en omver geduwde fiets.', 'Gedrag; niet vastgelegd.');
zie(1016, 'Pop-in.', 'Alleen in beweging (video-QA).');
zie(1005, 'Farming: zichtbaar werk, veldstanden, HUD.', 'Boerderij nog op slot in een nieuw spel; harnasbeelden bij #1243.');
zie(1004, 'Eigen identiteit golf en farming.', 'Minigame-HUD niet vastgelegd (harnas rendert zonder opmaak).');
zie(1003, 'Website, logo\'s en marketingbeeld.', 'Buiten het spel.');
zie(1000, 'Minigames in DS3.', 'Geen minigame gestart; harnas rendert zonder opmaak.');
zie(989, 'Uitleg met iconen en animaties.', 'Vraagt een missie met hulpaanbod.');
zie(987, 'Opening en eerste missies: zinnen en onthulling.', 'Tekst en verhaal; niet in een beeld te vatten.');
zie(963, 'Wachten in een cirkel: animatie en props.', 'Vraagt een missiestap met wachten.');
zie(962, 'Minder storytelling via QTE.', 'Vraagt missies te spelen.');
zie(958, 'Uit het water klimmen door de kade.', 'Gedrag; niet vastgelegd.');

// ---------- uitvoer ----------
const open = JSON.parse(fs.readFileSync('C:/Users/abuis/gde-qa/hertest-23-11/issues.json', 'utf8')).map((i) => i.number);
const alle = JSON.parse(fs.readFileSync('C:/Users/abuis/gde-qa/hertest-23-11/alle.json', 'utf8'));
const gedaan = new Set(items.map((i) => i.issue));
const mist = open.filter((n) => !gedaan.has(n));
if (mist.length) console.log('label hertest zonder oordeel:', mist.join(' '));
const extraNiet = alle.filter((i) => !open.includes(i.number) && !gedaan.has(i.number) && i.comments.some((c) => c.createdAt >= '2026-11-20' && /nog niet bekeken|wacht op beeld|hertest|niet in beeld/i.test(c.body))).map((i) => i.number);
const regressie = '../../_qa/regressie/rapport.html';
const tel = (o) => items.filter((i) => i.oordeel === o).length;
const data = {
  titel: 'Hertest in beeld, 23-11 (integratie-0.66)',
  inleiding: `<p>Build: branch <code>hertest-23-11</code> = integratie-0.66 (e24cbae81), gestaged met de prebuilt wereld van de hoofdmap. Beelden uit één Electron per groep via
<code>scripts/lib/electronrunner.cjs</code> (nieuw spel, wegwerpprofiel, klok 13-14 uur, helder weer tenzij anders vermeld), plus het UI-kritiekharnas (headless, nepdata) voor schermen die in een nieuw spel nog op slot zitten.
Beelden met "voor (22-11)" komen uit de hertestronde of het UI-kritiekharnas van 22-11. Alle oordelen zijn voorlopig: de coördinator beslist en sluit.</p>
<p>Issues met label <code>hertest</code>: ${open.length}. Opgenomen in deze pagina: ${items.length} (ook enkele zonder label die in een comment op beeld wachtten).
Beeldregressie (11 camerapunten, eerste referentieset): <a href="${regressie}">rapport</a> (in de worktree onder <code>_qa/regressie</code>).</p>`,
  bronnen: [
    `Issues met een comment "nog niet bekeken / wacht op beeld / hertest" sinds 20-11 maar zonder label en zonder oordeel hier (${extraNiet.length}): ${extraNiet.map((n) => `#${n}`).join(', ')}`,
  ],
  items,
};
fs.writeFileSync('oordelen.json', JSON.stringify(data, null, 1));
console.log('items', items.length, 'opgelost', tel('opgelost'), 'deels', tel('deels'), 'niet', tel('niet'), 'niet-te-zien', tel('niet-te-zien'), 'extra niet gedaan', extraNiet.length);

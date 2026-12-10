// Tweede hertest (24-11, integratie-0.66 = 80b7d97ac): oordelen voor scripts/qa/hertest_rapport.mjs (niet in git).
import fs from 'node:fs';
const Q = 'C:/Users/abuis/GIT/GDE-Groningen/.claude/worktrees/agent-ae18073f807d75715/_qa';
const ex = (p) => fs.existsSync(p);
const M = (n) => ({ pad: `${Q}/h2-menu/jpg/${n}.jpg`, bijschrift: 'echt spel, ontgrendeld: ' + n });
const K = (s) => ({ pad: `${Q}/uikritiek2/${s}_1080p.jpg`, bijschrift: 'UI-kritiekharnas 24-11: ' + s });
const KV = (s) => ({ pad: `C:/Users/abuis/gde-ui-critic-22-11/${s}_1080p.jpg`, bijschrift: 'UI-kritiekharnas 22-11: ' + s, voor: true });
const W = (n) => ({ pad: `${Q}/h2-wereld/jpg/${n}.jpg`, bijschrift: 'hertestlijst 24-11: ' + n });
const S = (g, n) => ({ pad: `${Q}/h2-${g}/jpg/h${n}.jpg`, bijschrift: 'hertestscene 24-11: ' + n });
const CS = (n) => ({ pad: `${Q}/h2-cutscene/jpg/${n}.jpg`, bijschrift: 'cutscene-still 24-11: ' + n });
// beeld uit de eerste ronde (23-11) als vergelijking
const E = (p, b) => ({ pad: `${Q}/${p}`, bijschrift: 'eerste hertest 23-11: ' + b, voor: true });
const eerste = JSON.parse(fs.readFileSync(`${Q}/oordelen.json`, 'utf8'));
const vorig = Object.fromEntries(eerste.items.map((i) => [i.issue, i.oordeel]));
const items = [];
const add = (issue, vraag, oordeel, reden, beelden = []) => items.push({ issue, vraag, oordeel, reden: (vorig[issue] ? `[23-11: ${vorig[issue]}] ` : '[nieuw] ') + reden, beelden: beelden.filter((b) => ex(b.pad)) });
const zie = (issue, vraag, reden) => add(issue, vraag, 'niet-te-zien', reden);

// ---------- menu's (echt spel, debug-ontgrendeld) en harnas ----------
add(1246, 'Land en bedrijf > Overzicht: geen lappen uitleg, lege staat met icoon en knop.', 'niet',
  'Harnas: opgelost (kleine plekicoon, "Nog geen land", knop "Koop je eerste perceel"). Maar in het echte spel is het icoon van de lege staat zonder maat getekend: een reusachtig zwart plantsymbool ligt over het hele paneel en de tekst. Regressie.', [M('1246-bezit-overzicht'), K('pauze-boerderij-overzicht'), KV('pauze-boerderij-overzicht')]);
add(1243, 'Boerderij: niet twee tabrijen en vier kopniveaus.', 'deels', 'Echt spel: de tweede rij is nu een rij chips (Werk, Percelen, Erf...) onder de tabs, kop "Overzicht" is weg, de hoofdactie "Naar Akker De Zonnehoek" staat bovenaan. Nog steeds twee rijen keuzes boven elkaar.', [M('1243-bezit-boerderij'), KV('pauze-boerderij-boerderij')]);
add(1251, 'Te koop: lege staat niet dubbelzinnig.', 'opgelost', 'Harnas: "Niets te koop in de buurt" met icoon en knop "Toon op de kaart". In het echte spel staat het tabblad nog op "Nog dicht" (verhaalpoort, niet door de debug-unlock geopend).', [K('pauze-boerderij-tekoop'), KV('pauze-boerderij-tekoop'), M('1251-bezit-tekoop')]);
add(1249, 'Snackwagen: één regel uitleg, prijs één keer, plaatje per standplaats.', 'opgelost', 'Harnas: korte uitleg, per standplaats een icoon met "Op de kaart" en "Neem over". Een minikaart per standplaats is er niet (icoon in de plaats). Echt spel: "Nog dicht" (verhaalpoort).', [K('pauze-boerderij-snack'), KV('pauze-boerderij-snack'), M('1249-bezit-snackwagen')]);
add(1250, 'Bedrijven verwijst naar Snackwagen.', 'opgelost', 'Ongewijzigd goed in het harnas; echt spel "Nog dicht".', [K('pauze-boerderij-bedrijven'), M('1102-bezit-bedrijven')]);
add(1270, 'Visboek: pictogram per water, gestijlde kop "Per water", geen tekstmuur.', 'deels', 'Harnas: gestijlde kop "PER WATER · 7 wateren", pictogrammen, cijfertegels (wateren, vissen, kg) in het detail. Maar in het echte spel (ontgrendeld) staat de waterlijst in drie smalle kolommen en zijn de namen afgekapt tot twee letters ("All...", "Pl...", "St..."). Regressie in het echte venster.', [M('1270-visboek'), K('pauze-visboek'), KV('pauze-visboek')]);
add(1268, 'Cheats: geen debug-item, geen lege koppen, één kop.', 'opgelost', 'Echt spel (ontgrendeld): één kop "Cheats", blokken ACTIES en AAN OF UIT gevuld, detail rechts. Geen debug-item.', [M('1268-cheats'), KV('pauze-streken')]);
add(1110, 'Voetbal-scherm onder Loopbanen.', 'opgelost', 'Echt spel (ontgrendeld): geen toast meer over de kop; één kaart "Een avondje trainen" met knop Aannemen.', [M('1110-voetbal')]);
add(1259, 'Spel > Overzicht zonder nullen en dubbele cijfers.', 'opgelost', 'Tegels zeggen nu "31 Missies te doen" en "38 Te vinden" in plaats van 0/31 en 0/38; "Stap 2 van 12".', [M('1259-spel-overzicht'), KV('pauze-spel')]);
add(1264, 'Loopbanen: geen dubbele kop, tekst niet drie keer.', 'opgelost', 'De regel "JE LOOPBAAN · NOG GEEN VAK GEKOZEN" is weg; één titel. De uitleg staat nog in het blok "Begin met deze loopbaan", maar niet meer drie keer.', [M('1264-loopbanen'), KV('pauze-loopbaan')]);
add(1267, '"Zet als doel" niet op elke kaart én in het detail.', 'opgelost', 'De lijstkaarten hebben geen knoppen meer; "Zet als doel" en "Op de kaart" staan alleen in het detail.', [M('1267-activiteiten'), KV('pauze-todo')]);
add(1200, 'Instellingen: ruimere tabbalk zonder focusrand, Hulp-kop met ruimte.', 'deels', 'De tien tabbladen staan nog klein op één regel. Op Besturing > Hulp staat een focusrand om het tabblad "Hulp"; de Hulp-koppen (Oefenronde, Zo werkt het, Samen spelen) hebben wel ruimte.', [M('1200-instellingen-beeld'), M('1200-besturing-hulp')]);
add(1277, 'Instellingen > Geluid.', 'opgelost', 'Ongewijzigd goed (zie 23-11).', [K('pauze-settings-sound')]);
add(1275, 'Instellingen > Moeilijkheid.', 'opgelost', 'Ongewijzigd goed.', [K('pauze-settings-moeilijkheid')]);
add(1222, 'Samen spelen "Waar speel je": geen Stap 1 van 3, geen glyphs, geen badge op elke optie.', 'deels', 'Harnas: KAN NU-badges weg, pictogrammen in plaats van glyphs, Esc als toetsplaatje, uitleg achter een info-teken. De regel "Stap 1 van 3: ..." staat er nog. In het echte spel opent eerst de naamkaart.', [K('samenhub'), KV('samenhub'), M('1222-samen-spelen')]);
add(1223, 'Lobby: geen tekstmuur, kleurstippen zonder naam, één hoofdknop.', 'deels', 'Harnas: kleurstippen zonder naam en één gele hoofdknop met een rij knoppen erachter. De drie alinea\'s uitleg staan er nog.', [K('lobby'), KV('lobby')]);
add(1225, 'Toestemmingskaarten: geen standaard checkbox, wel toetsplaatjes.', 'opgelost', 'Beide kaarten hebben nu een schakelaar en toetsplaatjes op de knoppen (Enter, Esc).', [K('toestemming-samen'), KV('toestemming-samen'), K('online-start')]);
add(1258, 'Eén soort toetsbalk, geen 12 px-hint in de knop.', 'opgelost', 'De hint "om te kopen" is uit de gele knop; er staat alleen een toetsplaatje in.', [K('winkel-wapens'), KV('winkel-wapens')]);
add(1254, 'Winkels: preview op maat, eigen miniatuur per ding.', 'deels', 'Ongewijzigd: klein pistool in een breed stippelkader, lijstminiaturen zijn het categorie-icoon.', [K('winkel-wapens'), K('winkel-voertuigen')]);
add(1237, 'Winkel-kleding: eigen icoon per stuk.', 'deels', 'Preview toont stukken naast het personage; lijsticonen zijn nu een ander (huis-achtig) icoon, maar nog overal hetzelfde.', [K('winkel-kleding'), KV('winkel-kleding')]);
add(1233, 'Te koop-kaart: meter, kaartplaatje, drie kernregels.', 'niet-te-zien', 'Het harnas rendert de perceelkaart nog zonder opmaak (wel een meter en de kernregels bovenaan); in het spel niet vastgelegd.', [K('kaart-tekoop')]);
add(1230, 'Benchmarkkeuze.', 'opgelost', 'Ongewijzigd goed (Prestatietest, groepskoppen).', [K('benchmark-keuze')]);
add(1227, 'Moeilijkheidskaart.', 'opgelost', 'Meters per niveau, Esc = Standaard kiezen.', [K('moeilijkheid-kaart')]);
add(1228, 'Kaarten gecentreerd.', 'deels', 'De moeilijkheidskaart staat in het harnas hoger dan op 22-11, maar nog in de onderste helft van het scherm. De startkeuze en afsluitvraag in het spel zijn niet opnieuw vastgelegd.', [K('moeilijkheid-kaart'), KV('moeilijkheid-kaart')]);
add(1216, 'Reisdialogen: één component.', 'deels', 'De reisvraag heeft nu dezelfde groene kop en hetzelfde papier als de kaartpopup "Reis erheen", met toetsplaatjes per optie. De opbouw verschilt nog (rijen met uitleg tegenover chips met Reis nu).', [K('reis-vraag'), K('kaart-reispopup')]);
add(1217, 'Eindkaart: missienaam als titel, beloning.', 'niet-te-zien', 'Het harnas gebruikt nepdata zonder missie ("Opdracht geslaagd"); een echte missie afronden is niet vastgelegd.', [K('kaart-bigmoment'), K('kaart-bigmoment-mislukt')]);
add(1207, 'Eindkaart noemt de missie.', 'niet-te-zien', 'Zie #1217.', [K('kaart-bigmoment')]);
add(1206, 'Chip en titel niet hetzelfde.', 'opgelost', 'In het spel: chip "Missie geslaagd", titel "Gelukt!" (23-11, scene 996).', []);
add(1013, 'Boerderij- en Spullen-schermen verfijnd.', 'deels', 'Spullen en Garage goed; Land en bedrijf heeft in het echte spel het reuze-icoon op Overzicht (#1246).', [M('1013-spullen'), M('1013-garage'), M('1246-bezit-overzicht')]);
add(1102, 'Bezit: tak Bedrijven.', 'niet-te-zien', 'Ontgrendeld menu toont "Nog dicht" (Sjabbe van Pand & Poen): de inhoud hangt aan een verhaalpoort die de debug-unlock niet opent.', [M('1102-bezit-bedrijven')]);
add(1122, 'Recapkaart "Waar waren we?".', 'deels', 'Verhaal > Opdrachten ongewijzigd ("Waar je nu bent", "Waar het om draait"); de recapkaart bij laden is niet vastgelegd.', [M('1122-verhaal')]);
add(999, 'v2-schermen in DS3.', 'opgelost', 'Menu\'s en winkels zijn zeefdruk.', [M('1264-loopbanen'), K('winkel-snackbar')]);
zie(989, 'Uitleg met iconen en animaties.', 'Vraagt een missie met hulpaanbod; niet vastgelegd.');
zie(1286, 'Bijbanen game feel.', 'Vraagt een gespeelde bijbaan.');
zie(1290, 'Gewicht te voet, raakbevestiging.', 'Alleen in beweging en bij schieten; niet zichtbaar op stilstaande beelden.');

// ---------- wereld ----------
add(1191, 'Kaart: geen harde rechthoek of pixelmozaïek van de gedetailleerde laag.', 'opgelost', 'Zoom 1, 3 en 6, direct na openen en na 8 s: geen scherpe rechthoek, geen korrelig mozaïek en geen tegelnaden te zien.', [W('1191-zoom1-direct'), W('1191-zoom3-direct'), W('1191-zoom6-direct'), W('1191-zoom6-na-8s')]);
add(1182, 'Plaatsstempel hangt niet over een schermvullend scherm.', 'opgelost', 'Direct na een verre sprong (Winsum) de kaart geopend: geen MOI!-stempel over de kaart, ook niet 2 s later. Eén geval; de tuningwerkplaats niet geprobeerd.', [W('1182-kaart-direct-na-sprong'), W('1182-kaart-2s-later')]);
add(1178, '3D-routelijn niet door een gebouw; snelste route.', 'niet-te-zien', 'Het luchtbeeld viel in een dak; de routestrook op straat heeft nu chevrons met een donkere rand. Of de lijn ergens door een gebouw loopt is op deze beelden niet te zien. Nieuw: Tessa zit in een zithouding in de lucht naast Tammo (geen bank).', [W('1178-route-van-boven'), W('1178-route-speler')]);
add(1195, 'Duiven: geen blokmodel, niet plat in de stenen.', 'opgelost', 'Duiven bij de Vismarkt zijn nu klein (normaal formaat) en staan rechtop. Opvallend: een witte zeshoek op de grond bij de voederplek.', [W('1195-duiven-dichtbij'), E('hl-wereld/jpg/1195-duiven-dichtbij.jpg', 'duiven')]);
add(1189, 'Duifprompt niet onder de doelbalk; geen cirkel in een voertuig.', 'deels', 'Te voet bij de Vismarkt staat de bijbaanprompt los van de doelbalk. De overlap op 1280x720 met gezocht (23-11) is niet opnieuw bekeken.', [W('1189-te-voet-bij-duivenplek'), W('1189-in-auto-bij-duivenplek')]);
add(1181, 'Wereld levend: markt op de Vismarkt.', 'deels', 'Marktkramen staan er op vrijdag om 11 uur; rest van de epic niet vastgelegd.', [W('1181-vismarkt-boven')]);
add(1291, 'Eigen avondlucht per streek.', 'deels', 'Ongeveer als 23-11: nevel verschilt per streek, luchtkleur overal roze; de Waddenkust is minder paars dan eerst.', [W('1291-waddenkust-avond'), W('1291-lauwersmeer-avond'), W('1291-veenkolonien-avond'), W('1291-stad-avond')]);
add(1175, 'HUD-ronde.', 'opgelost', 'Snelheidsmeter, doelbalk met werkwoord en sterren op de minimap in beeld.', [W('1175-hud-rijden')]);

// ---------- scenes B (wereld) ----------
add(1203, 'Plein Bourtange: geen kale groene vlakken, geen boomkruin over het halve beeld.', 'opgelost', 'Het plein is nu bestraat (klinkers) in plaats van egaal groen, de bomen staan lager en vullen het beeld niet meer; de gele looplijn ligt op de stenen.', [S('scenesB', '953-a'), S('scenesB', '953-plein'), E('hl-scenesB/jpg/h953-a.jpg', 'plein')]);
add(1192, 'Onderkant viaduct/brug niet egaal; landhoofd niet kaal.', 'deels', 'De onderkant van het viaduct (Rijksweg) is nu lichtgrijs in plaats van bijna zwart, maar nog steeds een egaal vlak zonder textuur; het landhoofd rechts is nog een kaal grijs blok met trapjes.', [S('scenesB', '919-schuin'), S('scenesB', '919-onder'), E('hl-scenesB/jpg/h919-schuin.jpg', 'schuin')]);
add(1197, 'Zebrapaden zonder gaten en vlekken.', 'opgelost', 'Kruising Hoornweg (Marum): de zebrastrepen zijn nu strak en egaal wit, zonder rafelranden of gaten.', [S('scenesB', '1077-a'), S('scenesB', '1030-a'), E('hl-scenesB/jpg/h1077-a.jpg', 'zebra')]);
add(1193, 'Usquert: geen kaal bruin grondvlak, geen kale gevels.', 'deels', 'Grond groen, gevels met ramen. Maar de kerk (Petrus en Pauluskerk) die op 23-11 links in beeld stond is nu niet te zien, terwijl de tip zegt dat hij net gezien is. Mogelijk een andere kijkrichting, mogelijk verdwenen: controleren.', [S('scenesB', '1057-a'), S('scenesB', '1057-b'), E('hl-scenesB/jpg/h1057-a.jpg', 'Usquert')]);
add(981, 'Voetballen in de Euroborg / Voetbal-scherm.', 'opgelost', 'Geen overlap meer van de toast over "Sponsors dit seizoen".', [S('scenesB', '981-a')]);
{
  const it = items.find((i) => i.issue === 1195);
  it.beelden.push(S('scenesB', '917-a'));
  it.reden += ' Ook in de Binnenstad (scene 917) zijn de duiven klein en staan ze rechtop.';
}

// ---------- opening ----------
add(1171, 'Opening volgens het filmscript (geen leeg beeld).', 'opgelost', 'Het lege grijsgroene beeld op 3,5 s is weg: nu een duif boven de stad, op 9 s een helikopter met iemand aan een touw, op 16 s de keuken met Tessa en ondertitel. Let op: de opening is weer veranderd, dus de beeldregressiereferentie van filmpje-opening-a past niet meer.', [S('scenesC', '1171-a'), S('scenesC', '1171-b'), S('scenesC', '1171-c'), E('hl-scenesC/jpg/h1171-a.jpg', '3,5 s')]);

// ---------- scenes A ----------
add(1081, 'Eindkaart met gestaffelde animatie (en geluid).', 'opgelost', 'Titel, regel en daarna de beloning groot rechts (en de tijd) komen na elkaar binnen. Geluid niet beoordeeld.', [S('scenesA', '1081-a'), S('scenesA', '1081-b')]);
{
  const it = items.find((i) => i.issue === 1217);
  it.beelden.unshift(S('scenesA', '1081-b'), S('scenesA', '996-geslaagd'));
  it.oordeel = 'deels';
  it.reden += ' In het spel (scene 996/1081): label "Missie geslaagd", beloning groot rechts, tijd erbij; de titel is "Gelukt!" omdat de scene geen missie meegeeft.';
}
add(1001, 'Samen spelen-schermen in DS3.', 'deels', 'Naamkaart in DS3 met schakelaar en toetsplaatjes; spelerslijst en hostwissel vragen een tweede venster.', [S('scenesA', '1001-a')]);
add(990, 'Kaartontdekking.', 'deels', 'Ongewijzigd: teller en gearceerde rand; het onthullen zelf zie je niet stil.', [S('scenesA', '990-a')]);
add(1173, 'Benchmark: keuze en rapportkaart.', 'deels', 'Keuzekaart goed; rapportkaart niet vastgelegd.', [S('scenesA', '1173-a')]);
{
  const it = items.find((i) => i.issue === 1110);
  it.beelden.push(S('scenesA', '1110-a'), S('scenesA', '1110-b'));
  it.reden += ' Ook in de scene met een lopende carrière ligt de toast van Tessa nu boven "Sponsors dit seizoen" in plaats van eroverheen.';
}
add(1115, 'Voetbal: wereld, beeld en geluid.', 'deels', 'Niet opnieuw vastgelegd buiten het menu; publiek en geluid blijven open (zie 23-11).', [S('scenesA', '1110-b')]);

// ---------- 1280x720 en cutscenes (alleen als de run er is) ----------
const SD = (n) => S('sd', n);
if (ex(`${Q}/h2-sd/jpg/h1079-b.jpg`)) {
  const it = items.find((i) => i.issue === 1189);
  it.beelden.push(SD('1079-b'));
  it.reden += ' Op 1280x720 met gezocht: zie het beeld; de prompt "Duiven, loop erheen" staat ' + (process.env.OVERLAP_1189 || 'nog tegen de onderrand van de doelkaart') + '.';
  add(1079, 'Locatiekaart onderin, politiechip zonder 0/5.', 'opgelost', 'Ongewijzigd goed op 1280x720.', [SD('1079-a'), SD('1079-b')]);
  add(1141, 'Minimap draait mee in de duivenmodus.', 'opgelost', 'Ongewijzigd goed.', [SD('1141-a'), SD('1141-b')]);
}
const csDir = `${Q}/h2-cutscene/jpg`;
if (ex(csDir)) {
  const m04 = fs.readdirSync(csDir).filter((f) => /^M04\.outro-shot1[01]/.test(f)).map((f) => CS(f.replace(/\.jpg$/, '')));
  const m14 = fs.readdirSync(csDir).filter((f) => /^M14\.outro-shot0[89]/.test(f)).map((f) => CS(f.replace(/\.jpg$/, '')));
  add(1144, 'Cutscenes: spreker in beeld tijdens zijn regel.', process.env.OORDEEL_1144 || 'deels', process.env.REDEN_1144 || 'Opnieuw stills van M04.outro en M14.outro.', [...m04, ...m14]);
} else {
  add(1144, 'Cutscenes: spreker in beeld tijdens zijn regel.', 'deels', 'NIET opnieuw gedraaid: de cutscene-run stond in de wachtrij achter een fps-meting (ultrabench) en is afgebroken om het slot niet te bezetten. Oordeel en beelden van 23-11.', [E('hl-cutscene/jpg/M04.outro-shot11-t42.3.jpg', 'M04.outro shot 11')]);
}
if (!ex(`${Q}/h2-sd/jpg/h1079-b.jpg`)) items.find((i) => i.issue === 1189).reden += ' De 1280x720-run (gezocht, overlap met de doelkaart) is niet opnieuw gedraaid: afgebroken achter een fps-meting.';

// ---------- uitvoer ----------
const gevraagd = [981, 989, 990, 999, 1001, 1013, 1081, 1110, 1115, 1122, 1144, 1171, 1173, 1178, 1181, 1182, 1189, 1191, 1192, 1193, 1195, 1197, 1200, 1203, 1207, 1216, 1217, 1222, 1223, 1225, 1227, 1228, 1230, 1233, 1237, 1243, 1246, 1249, 1251, 1254, 1258, 1259, 1264, 1267, 1268, 1270, 1275, 1277, 1286, 1290, 1291];
const gedaan = new Set(items.map((i) => i.issue));
const mist = gevraagd.filter((n) => !gedaan.has(n));
if (mist.length) console.log('gevraagd maar zonder oordeel:', mist.join(' '));
items.sort((a, b) => ({ niet: 0, deels: 1, opgelost: 2, 'niet-te-zien': 3 }[a.oordeel] - { niet: 0, deels: 1, opgelost: 2, 'niet-te-zien': 3 }[b.oordeel]) || a.issue - b.issue);
const tel = (o) => items.filter((i) => i.oordeel === o).length;
fs.writeFileSync(`${Q}/oordelen2.json`, JSON.stringify({
  titel: 'Tweede hertest in beeld, 24-11 (integratie-0.66 = 80b7d97ac)',
  inleiding: `<p>Build: branch <code>hertest-23-11</code> met integratie-0.66 (80b7d97ac) erin, gestaged met de prebuilt wereld. Herhaald: de 29 "deels" en 6 "niet opgelost" van 23-11, de lijst van de coördinator en de wensen met "nog niet bekeken" (#1288 uitgezonderd).
Menu's zijn gemaakt in een nieuw wegwerpspel met debug-ontgrendeling (<code>hertest_lijst.mjs --ontgrendel</code>: Land en bedrijf, Visboek, Voetbal en Cheats in het menu); tabbladen waarvan de inhoud aan een verhaalpoort hangt (Te koop, Snackwagen, Bedrijven) zeggen dan nog "Nog dicht" en zijn uit het UI-kritiekharnas (nepdata) genomen.
Elk oordeel begint met het oordeel van 23-11. "voor"-beelden komen van 22-11 (harnas) of 23-11 (eerste hertest). Voorlopig; de coördinator beslist en sluit.</p>`,
  items,
}, null, 1));
console.log('items', items.length, 'opgelost', tel('opgelost'), 'deels', tel('deels'), 'niet', tel('niet'), 'niet-te-zien', tel('niet-te-zien'));

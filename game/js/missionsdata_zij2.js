// Twaalf korte zijmissies in de open wereld (golf 3, pakket 29, audit "fun" bevinding 11): vreemden en eigenaardigheden van 2 tot 4
// minuten, verspreid over stad en provincie, elk met één grap. Data-only zoals missionsdata_zij.js (het sjabloon): bestaande stapsoorten
// (goto, choice, timing, hold), verzonnen mensen en bedrijven, echte plekken, satire zonder leed (niemand raakt gewond, ook geen dier),
// altijd zomer. Een foute keuze is een grap en kost niets; een timing kan niet falen (de laatste ronde lukt altijd) en kleurt alleen de uitslag.
// Plekken: `ll` (echte breedte en lengte) of een landmark met afstand, beide met snap 'walk': het dichtstbijzijnde bereikbare punt buiten
// gebouwen (missiontarget.js roadSpot). Tests: scripts/missionsdata_zij2_test.mjs.
//
// Samen spelen: elke zijmissie is van de wereld, dus van wie het spel opende. Een gast ziet het doel van de gastheer op de kaart en doet
// mee door erbij te zijn (goto en hold tellen als 'werkt', de keuze is een groepsstem, de timingtoets van een gast gaat naar de gastheer, coopstatus.js).
// De beloning gaat via succeed() door world.coopDeel naar iedereen die meedeed (per speler, in de eigen save); valt iemand weg of sluit hij later aan,
// dan verandert dat niets aan wat een speler al kreeg. Geen eigen voertuig, rekwisiet of scherm dat alleen de gastheer heeft.
import { wgsToWorld } from './rdnew.js';

// De defs die missions.js achter de eerste drie zijmissies toevoegt, in deze volgorde (missionicons.js volgt hem).
// Alleen achteraan toevoegen: de index van een zijmissie staat in de save.
export const ZIJ2_DEFS = ['vismarktkat', 'hangendekeuken', 'schansbeleg', 'kwelderselfie', 'kanoinhaven', 'havenmeeuw', 'veenwagen', 'zernikeusb', 'stationskoffer', 'pauwbijnienoord', 'koefietspad', 'aakerkklok'];

// Echte plekken (breedte, lengte). Het voorlopige punt wordt bij het starten naar de dichtstbijzijnde bereikbare grond gesnapt.
export const ZIJ2_PLEKKEN = {
  hangendekeuken: [53.3188, 6.8574],   // Appingedam, het Damsterdiep bij de hangende keukens
  schansbeleg: [53.0071, 7.1930],      // Bourtange, de schans
  kwelderselfie: [53.3745, 6.5640],    // Pieterburen, de zeedijk bij het dorp
  kanoinhaven: [53.3322, 6.2897],      // Zoutkamp, de haven
  havenmeeuw: [53.3322, 6.9242],       // Delfzijl, de haven
  veenwagen: [53.1058, 6.8776],        // Veendam, de Hoofdstraat
  zernikeusb: [53.2398, 6.5360],       // Zernike, de fietsenstalling bij het plein
  pauwbijnienoord: [53.1640, 6.3800],  // Leek, het park bij Nienoord
  koefietspad: [53.2008, 6.4955],      // Hoogkerk, het fietspad langs het kanaal
};

const at = (key, d = [0, 0]) => ({ ll: [ZIJ2_PLEKKEN[key][0] + d[0], ZIJ2_PLEKKEN[key][1] + d[1]], snap: 'walk' });
const lm = (name, off) => ({ landmark: name, off, snap: 'walk' });
const startVan = (spec, map, walk) => {
  if (spec.ll) { const [x, y] = wgsToWorld(spec.ll[0], spec.ll[1]); return walk(x, y); }
  const l = map && map.meta && Array.isArray(map.meta.landmarks) ? map.meta.landmarks.find((q) => q.name === spec.landmark) : null;
  return l ? walk(l.x + spec.off[0], l.y + spec.off[1]) : walk(100 + spec.off[0], 76 + spec.off[1]);
};
// drie timingrondes in oplopende moeilijkheid; de laatste ronde lukt altijd (geen failAt)
const rondes = (t) => t.map(([text, ok, bad], i) => ({ text, speed: 0.7 + i * 0.1, zone: [0.36 + i * 0.02, 0.64 - i * 0.02], ok, bad }));
const keuze = (who, text, opties) => ({ kind: 'choice', rounds: [{ who, text, options: opties.map(([label, reply]) => ({ label, reply })) }] });

// een zijmissie: goto naar de plek, een actieve stap (keuze of timing) en een afronding (timing of hold)
function zij({ mid, label, plek, intro, outro, timeUp, costRow, tagRows, reward, say, stages }) {
  return { type: 'stages', mid, side: true, label, plek, intro, outro, timeLimit: 300, timeUp, costRow, tagRows, reward, onFoot: true, say, stages };
}

export const ZIJ2_BRON = [
  zij({
    mid: 'vismarktkat', label: 'Een kat op de Vismarkt', plek: lm('Vismarkt', [0, 20]),
    intro: ['Visboer Teun heeft een kat die zichzelf al een jaar als vaste klant beschouwt. Vandaag zit hij op de kist met de makreel en kijkt je aan.', 'Doel: ga naar de kraam van Teun, kies een lokmiddel en til de kat met geduld van de kist af, voordat de eerste klant komt.'],
    outro: 'De kat zit in de schaduw van de kraam, tevreden en een tikje verbaasd. Teun verkoopt zijn makreel, en een klant vraagt of de kat bij de prijs zit.',
    timeUp: 'de eerste klant is er en de kat vindt het prima', costRow: ['Geregeld', 'De makreel is weer van Teun'], reward: 120,
    tagRows: { 'kat-zacht': ['De kat', 'Op zijn gemak verhuisd, met één poot omhoog'], 'kat-omweg': ['De kat', 'Via twee kisten en een emmer, maar hij ging'] },
    say: 'De Vismarkt, een kist makreel en een kat met een mening.',
    stages: [
      { kind: 'goto', target: lm('Vismarkt', [0, 20]), mode: 'foot', radius: 10, stop: 1, label: 'Ga naar de kraam van visboer Teun', say: 'De kraam met de blauwe luifel. De kat is niet te missen.' },
      { ...keuze('Visboer Teun', 'Wat lokt een kat van een kist makreel af?', [['Een bakje kattenbrokjes', 'Hij ruikt eraan, kijkt je aan en blijft zitten. Ruim een kwartier.'], ['Een touwtje met een veer', 'Hij volgt het met zijn ogen, niet met zijn lijf. Dat is een begin.'], ['Een lege kartonnen doos', 'Een kat kan nooit aan een doos voorbij. Hij springt erin.']]), kicker: 'Het lokmiddel', label: 'Kies hoe je de kat lokt', say: 'Niet de makreel zelf: iets wat hij leuker vindt dan de makreel.' },
      { kind: 'timing', kicker: 'De kat', help: 'til hem op als hij gaapt', goodAt: 2, tagGood: 'kat-zacht', tagLow: 'kat-omweg', label: 'Til de kat van de kist af', say: 'Wacht tot hij gaapt. Dan is hij het zachtst.', rounds: rondes([['Hij kijkt je recht aan.', 'Een poot gaat omhoog.', 'Hij legt zich terug neer.'], ['Hij likt een poot.', 'Nog een poot, nu naar jou.', 'Hij verzet zich niet maar blijft.'], ['Hij gaapt.', 'Hij hangt over je arm als een natte jas.', 'Hij hangt toch over je arm.']]) },
    ],
  }),
  zij({
    mid: 'hangendekeuken', label: 'Soep boven het Damsterdiep', plek: at('hangendekeuken'),
    intro: ['In Appingedam hangen de keukens van de huizen boven het water. Kok Fenna van restaurant De Zwevende Pan heeft een bord erwtensoep klaarstaan en haar loopjongen is zoek.', 'Doel: haal de soep op, draag hem in evenwicht over de loopbrug en lever hem af bij de gast, zonder te morsen.'],
    outro: 'De soep is aangekomen met een laagje over. Fenna noemt dat "garnering" en rekent het door.',
    timeUp: 'de gast heeft inmiddels een broodje gehaald', costRow: ['Bezorgd', 'Een bord erwtensoep, bijna vol'], reward: 130,
    tagRows: { 'soep-vol': ['De soep', 'Bijna vol, met één druppel als bonus'], 'soep-half': ['De soep', 'Halfvol. De rest zit in het Damsterdiep'] },
    say: 'Appingedam, de hangende keukens en een bord soep dat niet wil wachten.',
    stages: [
      { kind: 'goto', target: at('hangendekeuken'), mode: 'foot', radius: 10, stop: 1, label: 'Ga naar de keuken van Fenna in Appingedam', say: 'De keuken die boven het water hangt. De soep staat al klaar.' },
      { kind: 'timing', kicker: 'De soep', help: 'stap op de tel', goodAt: 2, tagGood: 'soep-vol', tagLow: 'soep-half', label: 'Draag de soep in evenwicht naar de loopbrug', say: 'Niet kijken naar het water, kijken naar de soep.', rounds: rondes([['Eerste drie treden naar beneden.', 'Droog gebleven.', 'Een golfje over de rand.'], ['De loopbrug trilt een beetje.', 'Evenwicht gehouden.', 'De soep doet een rondje.'], ['Een eend kijkt toe.', 'De eend is onder de indruk.', 'De eend krijgt een slok.']]) },
      { kind: 'hold', target: at('hangendekeuken', [0.0004, 0.0006]), radius: 12, time: 5, mode: 'foot', ticks: ['De gast pakt de lepel en proeft.', 'Hij knikt. Dat is een tip waard, zegt hij.'], label: 'Wacht tot de gast heeft geproefd', say: 'Blijf rustig staan tot er een knik komt.' },
    ],
  }),
  zij({
    mid: 'schansbeleg', label: 'Het beleg van Bourtange', plek: at('schansbeleg'),
    intro: ['Stichting Gelukkig Beleg wil vandaag de schans van Bourtange "innemen", in kostuum, met een picknickmand en een trompet. Ze hebben alleen de verkeerde richting gekozen.', 'Doel: ga naar de schans, kies de juiste ingang voor de belegeraars en blaas het signaal op de maat zodat ze tevreden binnenkomen.'],
    outro: 'De schans is ingenomen, met zelfgebakken cake. De commandant van de stichting noemt het de zachtste overwinning in jaren.',
    timeUp: 'de picknick is begonnen zonder beleg', costRow: ['Ingenomen', 'De schans, met cake en trompet'], reward: 130,
    tagRows: { 'beleg-maat': ['Het signaal', 'Op de maat: de poort ging open'], 'beleg-scheef': ['Het signaal', 'Scheef, maar ze waren al binnen'] },
    say: 'Bourtange, een schans, een trompet en een picknickmand.',
    stages: [
      { kind: 'goto', target: at('schansbeleg'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de schans van Bourtange', say: 'De wallen en het gras. De stichting staat bij de gracht.' },
      { ...keuze('Commandant Mulder van de stichting', 'Waar valt een beleg het mooist binnen?', [['Over de brug, in de rij', 'Beleefd en veilig. Er wordt geapplaudisseerd.'], ['Langs de molen, op de fiets', 'Het wordt een fietsbeleg. Heel Bourtange kijkt mee.'], ['Via het café, met een koffie', 'Een beleg met koffie is een beleg van de toekomst.']]), kicker: 'De ingang', label: 'Kies de ingang voor de belegeraars', say: 'Elke ingang is goed. Het gaat om de entree.' },
      { kind: 'timing', kicker: 'De trompet', help: 'blaas op de tel', goodAt: 2, tagGood: 'beleg-maat', tagLow: 'beleg-scheef', label: 'Blaas het signaal op de maat', say: 'Eén lange noot, en dan de rest.', rounds: rondes([['De eerste noot.', 'De poort kraakt open.', 'Een fluitje in plaats van een trompet.'], ['Het tweede motief.', 'De rij loopt in de pas.', 'De rij loopt in hun eigen pas.'], ['De slotnoot.', 'Applaus van de wal.', 'Applaus, uit medelijden.']]) },
    ],
  }),
  zij({
    mid: 'kwelderselfie', label: 'Een selfie bij de kwelder', plek: at('kwelderselfie'),
    intro: ['Aan de zeedijk bij Pieterburen staat een dagjesmens in een gele regenjas die op de kwelder een selfie wil met een zeehond. De zeehonden liggen er prachtig en hij wil dichterbij.', 'Doel: haal hem over om bij de dijk te blijven, kies een betere plek voor de foto en maak de foto zelf, ruim buiten het verlegen water.'],
    outro: 'De selfie is gelukt, met de zeehonden als stipjes erachter. De man vindt het een betere foto dan hij zelf bedacht had.',
    timeUp: 'de man heeft zijn eigen route gekozen en de dijk blijft leeg', costRow: ['Gemaakt', 'Een selfie op afstand, met zeehonden'], reward: 130,
    tagRows: { 'selfie-scherp': ['De foto', 'Scherp, met de zeehonden als stipjes'], 'selfie-wazig': ['De foto', 'Wazig, maar met een prachtige hand'] },
    say: 'Pieterburen, de zeedijk, een dagjesmens en een kwelder vol zeehonden.',
    stages: [
      { kind: 'goto', target: at('kwelderselfie'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de man in de gele regenjas bij de dijk', say: 'Hij staat op de dijk te zwaaien met zijn telefoon.' },
      { ...keuze('De man in de gele regenjas', 'Mag ik niet iets dichterbij?', [['Nee, de dijk is mooi genoeg', 'Hij zucht en kijkt over de dijk. "Dat is eigenlijk best mooi."'], ['Een verrekijker is beter dan twee stappen', 'Hij kijkt erdoor en roept: ik zie ze allemaal.'], ['Dichterbij wil de zeehond zelf', 'Hij begrijpt het. De zeehond blijft op de plaat.']]), kicker: 'De afstand', label: 'Overtuig de man om op de dijk te blijven', say: 'Alles is goed zolang hij op de dijk blijft.' },
      { kind: 'timing', kicker: 'De foto', help: 'druk af als de zeehond omkijkt', goodAt: 2, tagGood: 'selfie-scherp', tagLow: 'selfie-wazig', label: 'Maak de foto op het goede moment', say: 'Wacht tot er één omkijkt.', rounds: rondes([['Twee zeehonden slapen.', 'Klik, het ligt mooi.', 'Klik, een wolk.'], ['Eén gaapt.', 'Klik, de gaap zit erop.', 'Klik, de gaap is al weg.'], ['Een kijkt in de lens.', 'Klik. Een kijker, een lens, een moment.', 'Klik. De hand van de man staat erop.']]) },
    ],
  }),
  zij({
    mid: 'kanoinhaven', label: 'Een kano in de haven', plek: at('kanoinhaven'),
    intro: ['In de haven van Zoutkamp drijft een gehuurde kano zonder kanovaarder. Die zit op het terras en vraagt of iemand even wil kijken of de kano nog bestaat.', 'Doel: zoek de kano langs de kade, grijp hem bij het touw en breng hem terug naar de steiger.'],
    outro: 'De kano ligt weer aan de steiger. De kanovaarder bestelt een tweede kop koffie en vraagt of er ook een kano voor het terras bestaat.',
    timeUp: 'de kano ligt nu ergens in het wad, in zijn eigen vakantie', costRow: ['Opgehaald', 'Eén kano, droog en vastgelegd'], reward: 120,
    tagRows: { 'kano-vast': ['De kano', 'Vast met een knoop die iedereen respecteerde'], 'kano-los': ['De kano', 'Vast met een knoop die er niet mocht staan'] },
    say: 'Zoutkamp, de haven en een kano die denkt dat vakantie vrijheid is.',
    stages: [
      { kind: 'goto', target: at('kanoinhaven'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de kade in Zoutkamp', say: 'Op het terras zit de kanovaarder. De kano ligt ergens langs de kade.' },
      { kind: 'timing', kicker: 'De kano', help: 'grijp het touw op de tel', goodAt: 2, tagGood: 'kano-vast', tagLow: 'kano-los', label: 'Grijp het touw van de kano', say: 'Het touw drijft langs de kade. Pak het op het goede moment.', rounds: rondes([['De kano draait langzaam rond.', 'Je hebt het touw.', 'Net mis. Hij draait verder.'], ['Een eend laat hem schuiven.', 'Je hebt hem bij de kop.', 'Nog een keer.'], ['De kano raakt de kade.', 'Je hebt hem.', 'Je hebt hem toch.']]) },
      { kind: 'hold', target: at('kanoinhaven', [0.0003, 0.0004]), radius: 12, time: 5, mode: 'foot', ticks: ['Je legt de knoop. Hij houdt.', 'De kanovaarder kijkt vanaf het terras en steekt zijn duim op.'], label: 'Leg de kano vast aan de steiger', say: 'Een goede knoop is geduld.' },
    ],
  }),
  zij({
    mid: 'havenmeeuw', label: 'De meeuw van de haven', plek: at('havenmeeuw'),
    intro: ['In de haven van Delfzijl heeft een meeuw een frikandel uit de hand van een toerist gehaald. De toerist wil hem terug. De meeuw wil hem houden.', 'Doel: ga naar de kade, kies een ruil en wacht tot de meeuw de frikandel laat vallen. Er hoeft niemand te vliegen.'],
    outro: 'De frikandel is terug, de meeuw heeft een ruil en de toerist heeft een verhaal. De toerist besluit het niet meer op te eten.',
    timeUp: 'de meeuw is vertrokken met zijn buit en een gezicht van winst', costRow: ['Geruild', 'Een frikandel tegen een gunst'], reward: 120,
    tagRows: { 'meeuw-ruil': ['De meeuw', 'Een eerlijke ruil, zonder gekrijs'], 'meeuw-krijs': ['De meeuw', 'Veel gekrijs, maar de ruil lukte'] },
    say: 'Delfzijl, de haven, een toerist en een meeuw met een plan.',
    stages: [
      { kind: 'goto', target: at('havenmeeuw'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de toerist op de kade in Delfzijl', say: 'De man met de lege hand en het schuldige gezicht.' },
      { ...keuze('De toerist', 'Wat biedt je een meeuw voor een frikandel?', [['Een zakje friet', 'Hij proeft, kijkt je aan en weegt af. Een goede ruil.'], ['Een visje van de kade', 'Dat is een compliment. Hij laat de frikandel liggen.'], ['Een paar nette woorden', 'Hij kijkt je aan en krijst. Dan toch maar friet.']]), kicker: 'De ruil', label: 'Kies wat je de meeuw biedt', say: 'Een meeuw is niet te vertrouwen, maar wel te overtuigen.' },
      { kind: 'timing', kicker: 'De meeuw', help: 'pak de frikandel op de tel', goodAt: 2, tagGood: 'meeuw-ruil', tagLow: 'meeuw-krijs', label: 'Pak de frikandel terug op het goede moment', say: 'Pas als de meeuw zijn snavel opent.', rounds: rondes([['De meeuw draait zijn kop.', 'De frikandel schuift.', 'Hij houdt vast.'], ['De meeuw doet een stap.', 'De frikandel valt bijna.', 'Hij pikt nog een keer.'], ['De meeuw kijkt naar de friet.', 'Hij laat los.', 'Hij laat uiteindelijk los.']]) },
    ],
  }),
  zij({
    mid: 'veenwagen', label: 'De wagen in de Hoofdstraat', plek: at('veenwagen'),
    intro: ['In de Hoofdstraat van Veendam staat een kermiswagen van Familie Kempenaar veel te lang voor de bocht. De chauffeur durft niet verder en de bakker voor de deur is al drie keer naar buiten gekomen.', 'Doel: help de chauffeur, kies de route om het plein heen en geef hem op de tel de ruimte om te keren.'],
    outro: 'De wagen staat weer in de goede richting. De bakker deelt een puntzak uit en vraagt of de volgende wagen wat korter kan.',
    timeUp: 'de bakker heeft de politie niet gebeld, maar hij overweegt het', costRow: ['Gekeerd', 'Eén wagen en een bakker met een puntzak'], reward: 130,
    tagRows: { 'wagen-soepel': ['De bocht', 'In één keer rond, met een zwaai van de chauffeur'], 'wagen-krap': ['De bocht', 'In vijf keer rond, met zeer veel handgebaren'] },
    say: 'Veendam, de Hoofdstraat en een wagen die langer is dan de straat.',
    stages: [
      { kind: 'goto', target: at('veenwagen'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de wagen in de Hoofdstraat', say: 'De wagen met de gekleurde bollen op het dak.' },
      { ...keuze('Chauffeur Kempenaar', 'Links om het plein, of rechts langs de bakker?', [['Links om het plein', 'Het plein is ruim genoeg. Een kind zwaait.'], ['Rechts langs de bakker', 'De bakker houdt zijn adem in en zijn kroket vast.'], ['Eerst een kop koffie', 'De chauffeur is er blij mee. Daarna kiest hij zelf.']]), kicker: 'De route', label: 'Kies de route om de bocht', say: 'Een goede route is een route met veel ruimte.' },
      { kind: 'timing', kicker: 'De bocht', help: 'geef een teken op de tel', goodAt: 2, tagGood: 'wagen-soepel', tagLow: 'wagen-krap', label: 'Wijs de chauffeur door de bocht', say: 'Niet te vroeg zwaaien, niet te laat.', rounds: rondes([['De achterkant komt in beeld.', 'Eén zwaai en hij draait.', 'Je zwaait een beetje scheef.'], ['De neus van de wagen gaat naar links.', 'Ruim genoeg.', 'Net genoeg.'], ['De bocht is bijna rond.', 'Hij is eruit.', 'Hij is er toch uit.']]) },
    ],
  }),
  zij({
    mid: 'zernikeusb', label: 'De usb-stick van Zernike', plek: at('zernikeusb'),
    intro: ['Op Zernike zoekt een studente van de studievereniging De Rekenlinde haar usb-stick. Die hangt tussen tweehonderd fietsen aan een sleutelhanger van een flamingo.', 'Doel: zoek haar fiets in de stalling, kies de juiste fiets en haal de stick op het goede moment uit het mandje.'],
    outro: 'De stick zit in de tas, het proefschrift in de stick. De studente belooft de volgende keer een back-up te maken, en een hartje op de flamingo.',
    timeUp: 'de deadline is verstreken en de flamingo niet', costRow: ['Teruggevonden', 'Een usb-stick met een flamingo'], reward: 130,
    tagRows: { 'usb-snel': ['De stick', 'In één keer teruggevonden'], 'usb-omweg': ['De stick', 'Na drie verkeerde fietsen, maar gevonden'] },
    say: 'Zernike, een fietsenstalling en een flamingo aan een sleutelhanger.',
    stages: [
      { kind: 'goto', target: at('zernikeusb'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de fietsenstalling op Zernike', say: 'Tweehonderd fietsen. De flamingo moet er ergens tussen hangen.' },
      { ...keuze('De studente van De Rekenlinde', 'Welke fiets is het?', [['De roze met de rammelende bel', 'Dat is haar fiets niet, maar de bel is prachtig.'], ['De blauwe zonder zadel', 'Zonder zadel, maar met de flamingo. Dit is hem.'], ['De groene met de stickers', 'Heel veel stickers, maar geen flamingo.']]), kicker: 'De fiets', label: 'Kies de fiets van de studente', say: 'Kijk naar het sleuteltje, niet naar de bel.' },
      { kind: 'timing', kicker: 'De stick', help: 'pak hem op de tel', goodAt: 2, tagGood: 'usb-snel', tagLow: 'usb-omweg', label: 'Haal de stick uit het fietsmandje', say: 'Tussen de tassen en een lege fles. Pak hem als hij glinstert.', rounds: rondes([['Er glinstert iets.', 'De stick, in één greep.', 'Het is een blikje.'], ['Er glinstert weer iets.', 'De stick zit eraan.', 'Een sleutelhanger, geen stick.'], ['De flamingo knikt mee met de wind.', 'Hij zit eraan.', 'Je hebt hem uiteindelijk.']]) },
    ],
  }),
  zij({
    mid: 'stationskoffer', label: 'Een koffer bij het station', plek: lm('Hoofdstation Groningen', [0, 40]),
    intro: ['Bij het station staat een reiziger met een cellokoffer, een tas met taart en een trein over vier minuten. Zijn koffer is nu al breder dan de poortjes.', 'Doel: help de reiziger bij de ingang, kies hoe de koffer door de poortjes gaat en loop op de tel mee naar het perron.'],
    outro: 'De trein vertrekt met cello, taart en een reiziger die door het raam zwaait. De conducteur noemt het een zeldzaam geslaagd dagje.',
    timeUp: 'de trein is weg en de taart blijft', costRow: ['Gehaald', 'Eén trein, één cello en één taart'], reward: 130,
    tagRows: { 'koffer-vlot': ['De trein', 'Gehaald met de deuren al dicht, bijna'], 'koffer-net': ['De trein', 'Gehaald op de laatste seconde, met taart'] },
    say: 'Het station, een cellokoffer en een trein over vier minuten.',
    stages: [
      { kind: 'goto', target: lm('Hoofdstation Groningen', [0, 40]), mode: 'foot', radius: 10, stop: 1, label: 'Ga naar de reiziger bij het station', say: 'De man met de taart, de cello en de wanhoop.' },
      { ...keuze('De reiziger', 'Hoe krijg ik dit door de poortjes?', [['Rechtop, als een soldaat', 'Hij staat rechtop. De poortjes vinden het prima.'], ['Gewoon schuin, en veel vertrouwen', 'De cello past. De taart ook, bijna.'], ['Via het brede poortje, de rolstoelpoort', 'Dat is de bedoeling van dat poortje. Hij is erdoor.']]), kicker: 'De poortjes', label: 'Kies hoe de koffer door het poortje gaat', say: 'Elke manier werkt, zolang het snel is.' },
      { kind: 'timing', kicker: 'Het perron', help: 'loop op de tel mee', goodAt: 2, tagGood: 'koffer-vlot', tagLow: 'koffer-net', label: 'Loop op de maat mee naar het perron', say: 'Niet rennen met een cello. Snel lopen.', rounds: rondes([['De trap op.', 'De trap is genomen.', 'Een trede overgeslagen.'], ['Over het perron.', 'Op de maat.', 'Een stap uit de maat.'], ['De deur is nog open.', 'Binnen, met taart.', 'Binnen, zonder zorgen.']]) },
    ],
  }),
  zij({
    mid: 'pauwbijnienoord', label: 'Een pauw bij Nienoord', plek: at('pauwbijnienoord'),
    intro: ['In het park bij Nienoord loopt een pauw die ontsnapt is uit zijn eigen tuin. Hij staat midden op het fietspad en laat zijn staart zien aan iedereen die langsfietst. Niemand durft erlangs.', 'Doel: ga naar het park, lok de pauw terug met wat graan en wacht tot hij terug is in zijn tuin.'],
    outro: 'De pauw staat weer in zijn tuin en laat zijn staart zien aan niemand. Hij lijkt teleurgesteld, de fietsers niet.',
    timeUp: 'de pauw heeft het fietspad tot zijn eigen terras verklaard', costRow: ['Teruggebracht', 'Eén pauw, zonder ruzie'], reward: 130,
    tagRows: { 'pauw-rustig': ['De pauw', 'Rustig terug, met de staart nog open'], 'pauw-omweg': ['De pauw', 'Via twee struiken en een bankje, maar terug'] },
    say: 'Het park bij Nienoord, een pauw en een fietspad vol bewonderaars.',
    stages: [
      { kind: 'goto', target: at('pauwbijnienoord'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar de pauw bij Nienoord', say: 'Hij staat midden op het pad. Je ziet hem van ver.' },
      { kind: 'timing', kicker: 'De pauw', help: 'strooi als hij zijn staart sluit', goodAt: 2, tagGood: 'pauw-rustig', tagLow: 'pauw-omweg', label: 'Lok de pauw met een handje graan', say: 'Een handje per keer. Hij kijkt, hij twijfelt, hij komt.', rounds: rondes([['Hij laat zijn staart zien.', 'Hij doet een stap.', 'Hij draait zijn kont naar je toe.'], ['Hij kijkt naar het graan.', 'Hij volgt je.', 'Hij volgt je na een omweg.'], ['De tuin is vijftien meter weg.', 'Hij loopt naar binnen.', 'Hij loopt naar binnen, met opgeheven kop.']]) },
      { kind: 'hold', target: at('pauwbijnienoord', [0.0002, 0.0003]), radius: 12, time: 5, mode: 'foot', ticks: ['Hij loopt rond in zijn tuin.', 'Hij sluit zijn staart. Hij is thuis.'], label: 'Wacht tot de pauw in zijn tuin staat', say: 'Blijf stil staan. Een pauw gaat pas als hij dat wil.' },
    ],
  }),
  zij({
    mid: 'koefietspad', label: 'Een koe op het fietspad', plek: at('koefietspad'),
    intro: ['Op het fietspad langs het kanaal bij Hoogkerk staat koe Bertha, uit haar weiland gestapt om te zien hoe de buren het doen. Ze blokkeert vier racefietsers en één bakfiets.', 'Doel: ga naar Bertha, kies hoe je haar vriendelijk terugdraait en loop op de maat met haar terug naar het weiland.'],
    outro: 'Bertha staat weer in het weiland en kijkt uit over het fietspad alsof er niets gebeurd is. De racefietsers vragen of ze dit vaker doet.',
    timeUp: 'de racefietsers hebben besloten dat ze toch wel pauze nodig hadden', costRow: ['Teruggebracht', 'Eén koe, vriendelijk en zonder file'], reward: 130,
    tagRows: { 'koe-maat': ['Bertha', 'Op haar eigen tempo, met de bel mee'], 'koe-traag': ['Bertha', 'Op haar eigen tempo, dat langzaam is'] },
    say: 'Hoogkerk, het kanaal, een fietspad en een koe met belangstelling.',
    stages: [
      { kind: 'goto', target: at('koefietspad'), mode: 'foot', radius: 12, stop: 1, label: 'Ga naar koe Bertha op het fietspad bij Hoogkerk', say: 'Een koe op het fietspad is moeilijk te missen.' },
      { ...keuze('Een racefietser', 'Hoe draai je een koe terug zonder dat ze het merkt?', [['Een bos gras voor haar neus', 'Ze volgt het gras, en jou, en de hele file.'], ['Haar bel een beetje laten rinkelen', 'Ze kijkt op. Ze vindt het een goed idee van zichzelf.'], ['Gewoon vragen, heel beleefd', 'Ze kijkt je aan. Een koe respecteert beleefdheid.']]), kicker: 'De draai', label: 'Kies hoe je Bertha terugdraait', say: 'Alles werkt, als je er maar vriendelijk bij blijft.' },
      { kind: 'timing', kicker: 'Bertha', help: 'loop mee op de bel', goodAt: 2, tagGood: 'koe-maat', tagLow: 'koe-traag', label: 'Loop op de maat van de bel mee naar het weiland', say: 'Bertha bepaalt het tempo. Jij volgt de bel.', rounds: rondes([['De bel klinkt traag.', 'Gelijk met de bel.', 'Een stap te vroeg.'], ['Een pas, een pauze.', 'In de maat.', 'Net niet.'], ['Het hek is open.', 'Ze loopt naar binnen.', 'Ze loopt naar binnen, na een grasje.']]) },
    ],
  }),
  zij({
    mid: 'aakerkklok', label: 'De sleutel van het klokkenspel', plek: lm('Der Aa-kerk', [0, 15]),
    intro: ['De koster van de Der Aa-kerk is de sleutel van het klokkenspel kwijt, vlak voor het middaguur. Hij weet nog dat hij hem bij een bakfiets heeft neergelegd.', 'Doel: zoek de sleutel in de buurt van de kerk, kies waar je kijkt en geef hem op tijd door voor de klokken beginnen.'],
    outro: 'Op de slag van twaalf klinkt een walsje over de binnenstad. De koster weet niet meer of dat zijn bedoeling was, maar het klinkt prachtig.',
    timeUp: 'de klokken blijven stil, de duiven vinden het prima', costRow: ['Teruggevonden', 'Eén sleutel en een walsje om twaalf uur'], reward: 130,
    tagRows: { 'sleutel-op-tijd': ['De sleutel', 'Op tijd, de klokken begonnen op de seconde'], 'sleutel-laat': ['De sleutel', 'Net te laat, de klokken begonnen een tel later'] },
    say: 'De Der Aa-kerk, een kwijtgeraakte sleutel en een klokkenspel dat niet wil wachten.',
    stages: [
      { kind: 'goto', target: lm('Der Aa-kerk', [0, 15]), mode: 'foot', radius: 10, stop: 1, label: 'Ga naar de koster bij de Der Aa-kerk', say: 'De koster staat bij de deur en zoekt in zijn zakken.' },
      { ...keuze('De koster', 'Waar zou hij liggen?', [['Onder de bakfiets bij het hek', 'Een sleutel die zich in de schaduw verstopt. Dat zou kunnen.'], ['In het mandje van de bakfiets', 'Tussen de bloemen. Daar zit hij.'], ['Op het bankje waar de duiven zitten', 'De duiven kijken weg. Dat is verdacht.']]), kicker: 'Het zoeken', label: 'Kies waar je naar de sleutel zoekt', say: 'Elke plek is goed. Zoek vooral snel.' },
      { kind: 'timing', kicker: 'De sleutel', help: 'geef hem door op de tel', goodAt: 2, tagGood: 'sleutel-op-tijd', tagLow: 'sleutel-laat', label: 'Geef de sleutel op de tel door aan de koster', say: 'De klok heeft haast. De koster ook.', rounds: rondes([['Nog vijf minuten.', 'De sleutel zit in zijn hand.', 'Hij valt, maar je pakt hem.'], ['Nog twee minuten.', 'Hij draait de sleutel om.', 'Hij draait hem de andere kant op.'], ['De wijzers staan op twaalf.', 'Het eerste klokje klinkt.', 'Het tweede klokje klinkt iets te laat.']]) },
    ],
  }),
];

export function buildZij2Defs({ map, walk }) {
  return ZIJ2_BRON.map((z) => {
    const { plek, ...def } = z;
    return { ...def, start: startVan(plek, map, walk) };
  });
}

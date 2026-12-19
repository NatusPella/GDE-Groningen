// Zijverhalen met een omkering, een hart en een ding (#1621, backlog AAA 13-12, vergelijk-zijverhalen G1, G3, G4, G7).
// Elke zijmissie (missionsdata_zij.js en missionsdata_zij2.js) is een klein verhaal met vier delen die hier als data staan:
//   omkering  wat het eigenlijk bleek te zijn (de verwachting van de intro draait om, in één zin);
//   hart      wat er daarna veranderd is voor de mensen of het dier (één zin, warm, nooit zwaar);
//   ding      een tastbaar aandenken in je verzameling (voorwerp, foto, recept of contact), geen geld;
//   bericht   "Ik bel je nog": een korte boodschap van de bijfiguur, na afloop in beeld (vervolg met een veld volgt later).
// Het sjabloon voor een nieuwe zijmissie staat in docs/ZIJVERHAAL-SJABLOON.md. Alles is tekst zonder stem (besluit 19-12 in
// docs/CANON-BESLUITEN-13-12.md: zijverhalen blijven stil, zoals het data-bestand al zei). Verzonnen mensen, satire zonder leed, altijd zomer.
//
// Puur: geen DOM, geen wereld. De vlag `aandenken:zij:<mid>` staat in de verhaalstand van de speler en valt mee in de save, zoals bij
// souvenirs.js; alleen bij een echt gehaalde missie, niet bij een herhaling. Alleen achteraan toevoegen.
//
// Samen spelen: per speler (#429). De missie is van de wereld (wie het spel opende); wie meedoet (Meedoen J) krijgt het ding in zijn eigen
// verzameling via succeed(), een gast die kijkt krijgt niets. Valt iemand weg of sluit hij later aan, dan verandert er niets aan wat al is
// toegekend; er gaat niets over het net. Test: scripts/zijdingen_test.mjs.

import { ARC_ITEMS } from './sidearcs.js'; // #1381 #1382: the side-story arcs per area add their keepsakes after these
import { ZIJDINGEN_GEBIED2 } from './zijdingen_gebied2.js'; // #1383 en #1384: de bogen van de stad en van het Westerkwartier en Gorecht

export const ZIJ_SOORTEN = Object.freeze({ voorwerp: 'Voorwerp', foto: 'Foto', recept: 'Recept', contact: 'Contact' });

const BASE = {
  snackbaroverlast: {
    soort: 'voorwerp', naam: 'Een puntzak met drie handtekeningen', regel: 'Van de Dikke Banden, met een tekeningetje van een fatbike in walstempo.',
    omkering: 'De Dikke Banden hingen niet rond: ze oefenden een wals voor een bruiloft en zochten een stoep met galm.',
    hart: 'Rinus laat ze voortaan elke donderdag onder zijn luifel repeteren, en de klanten klappen mee.',
    bericht: { van: 'Rinus', tekst: 'Ze zijn terug, nu met een strijkkwartet. Ik heb stoelen gezet. Kom je luisteren?' },
  },
  picknickgans: {
    soort: 'foto', naam: 'De gans op het kleed, trots', regel: 'Hij staat in het midden van de foto en het dispuut er netjes omheen.',
    omkering: 'De gans at de broodjes niet op: hij bewaakte ze, omdat het dispuut vorig jaar een vriend van hem had weggejaagd.',
    hart: 'De Natte Sok dekt voortaan een tweede kleed voor hem, aan de waterkant, met één broodje.',
    bericht: { van: 'De Natte Sok', tekst: 'Hij zit weer op zijn kleed. Volgens het dispuut heet hij nu Voorzitter.' },
  },
  trouwfoto: {
    soort: 'foto', naam: 'Joris, Lieke, de toren en de duif', regel: 'Scherp genoeg om op te hangen, wazig genoeg om over te praten.',
    omkering: 'De fotograaf stond niet in de file: hij zat al een uur op het terras, omdat het bruidspaar zelf een foto met een vreemde wilde.',
    hart: 'Joris en Lieke hangen de foto boven het bed, en de duif krijgt elk jaar een kaartje op hun trouwdag.',
    bericht: { van: 'Lieke', tekst: 'De foto hangt! Joris wil er een poster van. Ik heb nee gezegd, maar het duurde even.' },
  },
  vismarktkat: {
    soort: 'voorwerp', naam: 'Een makreelkaartje van Teun', regel: 'Voor tien kaartjes krijg je een gratis makreel. Teun heeft er een bij de kat gestoken.',
    omkering: 'De kat zat niet op de makreel: hij zat op de kist omdat daaronder een vergeten bonnetje met zijn naam lag.',
    hart: 'Teun zet een kussentje naast de weegschaal. De kat gebruikt het alleen als er klanten staan.',
    bericht: { van: 'Teun', tekst: 'De kat heeft zelf een klant weggestuurd. Daarna kwam hij terug met een grotere. Ik zeg niks.' },
  },
  hangendekeuken: {
    soort: 'recept', naam: 'De erwtensoep van De Zwevende Pan', regel: 'Eerst het water, dan het geduld, en nooit over de brug rennen.',
    omkering: 'De gast wachtte niet op soep: hij had de loopjongen zelf gevraagd om te verdwijnen, om de laatste lepel zelf te mogen brengen.',
    hart: 'De loopjongen mag voortaan het eerste bord brengen en Fenna loopt vijf passen achter hem, voor de zekerheid.',
    bericht: { van: 'Fenna', tekst: 'Er staat een bord voor je klaar. Geen haast, hij is al twee keer opgewarmd door het raam.' },
  },
  schansbeleg: {
    soort: 'voorwerp', naam: 'Een trompetmondstuk, een beetje plakkerig', regel: 'Het ruikt naar cake. De commandant noemt het een erewapen.',
    omkering: 'De stichting had de richting niet verkeerd gekozen: de picknick stond aan de andere kant, en dat wisten ze al drie jaar.',
    hart: 'Elk jaar innemen ze de schans nu van achteren, met de bezoekers erbij die een stukje cake krijgen.',
    bericht: { van: 'De commandant', tekst: 'Volgend jaar weer. Ik zet jouw naam op het bordje bij de ingang, in kleine letters, voor de sfeer.' },
  },
  kwelderselfie: {
    soort: 'foto', naam: 'Een selfie op afstand, met stipjes', regel: 'De zeehonden zijn klein, de jas is geel, de man lacht eerlijk.',
    omkering: 'De man wilde geen selfie met een zeehond: hij wilde bewijzen aan zijn zus dat hij ooit buiten was geweest.',
    hart: 'Hij stuurt de foto naar zijn zus, en zij belt voor het eerst in een jaar terug.',
    bericht: { van: 'De man in het geel', tekst: 'Mijn zus komt volgende maand met de trein. Ik neem een verrekijker mee in plaats van een telefoon.' },
  },
  kanoinhaven: {
    soort: 'voorwerp', naam: 'Een stuk touw met een nette knoop', regel: 'Het is de knoop van de kanovaarder. Hij zegt dat hij hem zelf bedacht heeft.',
    omkering: 'De kano was niet kwijt: de kanovaarder had hem zelf verstopt, omdat hij nog even wilde zitten.',
    hart: 'Hij vaart volgende week alsnog, maar nu met een kop koffie in de houder en een tijd waarop hij terug is.',
    bericht: { van: 'De kanovaarder', tekst: 'Ik ben terug op tijd. Ik heb het gemeld bij het terras. Ze waren verbaasd.' },
  },
  havenmeeuw: {
    soort: 'contact', naam: 'De meeuw van Delfzijl, op afstand', regel: 'Een telefoon heeft hij niet; de toerist weet nu wel waar hij zit.',
    omkering: 'De meeuw pikte de frikandel niet uit hebzucht: de toerist hield hem zo vast dat het wel een uitnodiging leek.',
    hart: 'De toerist deelt voortaan elke dag een patatje met de kade, en de meeuw komt zelf aangelopen.',
    bericht: { van: 'De toerist', tekst: 'Hij zit weer op de paal. Ik heb hem een frikandel gebracht, en nu is hij beledigd, want hij wilde een kroket.' },
  },
  veenwagen: {
    soort: 'recept', naam: 'De puntzak van de bakker, met kaneel', regel: 'Je neemt zoveel kaneel als je durft, en dan nog een snuf.',
    omkering: 'De chauffeur durfde de bocht niet in: hij had geen rijbewijs voor een wagen, alleen voor een tractor.',
    hart: 'Familie Kempenaar zet een derde persoon op de wagen, en de bakker krijgt een bedankbord op het dak.',
    bericht: { van: 'De bakker', tekst: 'De wagen is om de bocht en de bocht heeft zijn naam gekregen: de Kempenaarbocht. Er is een bordje, en een puntzak voor jou.' },
  },
  zernikeusb: {
    soort: 'voorwerp', naam: 'Een flamingo aan een sleutelhanger', regel: 'Hij hing aan de stick. Nu hangt hij aan jouw sleutelbos, en het proefschrift is veilig.',
    omkering: 'De stick was niet kwijt: de studente had hem zelf aan een fiets gehangen, omdat ze de flamingo wilde laten uitwaaien.',
    hart: 'Ze maakt een back-up van alles, en de flamingo krijgt een eigen plek op de kast.',
    bericht: { van: 'De studente', tekst: 'Mijn proefschrift is af. De flamingo staat naast het diploma. Ik heb dat zo geregeld.' },
  },
  stationskoffer: {
    soort: 'foto', naam: 'Cello en taart op het perron', regel: 'Op het perron, net voor het sluiten van de deur. Het licht is mooi.',
    omkering: 'De taart was niet voor de reis: hij was voor de conducteur, die vandaag jarig bleek te zijn.',
    hart: 'De conducteur laat de deur twee tellen langer open, voor iedereen met een koffer, dag na dag.',
    bericht: { van: 'De reiziger', tekst: 'We hebben in de coupé gespeeld. De conducteur zong mee. Hij kent maar één couplet, maar hij zingt het goed.' },
  },
  pauwbijnienoord: {
    soort: 'foto', naam: 'Een pauw die niemand wil zien', regel: 'Hij kijkt je aan alsof jij het kunstwerk bent.',
    omkering: 'De pauw was niet ontsnapt: de eigenaar had hem in de tuin laten staan, op het fietspad, voor het publiek.',
    hart: 'De eigenaar zet een bankje langs het pad, de fietsers stoppen, en de pauw heeft eindelijk zijn zin.',
    bericht: { van: 'De eigenaar van de pauw', tekst: 'Hij laat zijn staart nu alleen zien als er minstens vijf mensen zijn. Dat vind ik een mooie regel.' },
  },
  koefietspad: {
    soort: 'contact', naam: 'Bertha, via de boer', regel: 'Je mag hem bellen als ze weer op wandel is. Hij neemt niet altijd op, hij zit meestal op de trekker.',
    omkering: 'Bertha liep niet weg: ze deed de ronde die de boer haar jaren geleden leerde, en niemand had hem verteld dat het fietspad ertussen was gekomen.',
    hart: 'Er komt een hekje met een draaipoort, en de racefietsers noemen haar nu de portier.',
    bericht: { van: 'De boer', tekst: 'Bertha staat bij het hek en wacht. Er staat een racefietser bij haar. Ze hebben het over het weer.' },
  },
  aakerkklok: {
    soort: 'voorwerp', naam: 'De sleutel van het klokkenspel, een kopie', regel: 'De koster heeft hem laten maken. Hij zegt: gebruik hem nooit, maar bewaar hem goed.',
    omkering: 'De sleutel was niet kwijt: hij hing al een week aan de bakfiets, en de bakfiets hoorde bij de koster zelf.',
    hart: 'Elke dag om twaalf uur speelt de koster een walsje, en een paar mensen op het plein stoppen even.',
    bericht: { van: 'De koster', tekst: 'Vandaag speelde ik het walsje iets sneller. De duiven vonden het niet erg. Ik wel, een beetje.' },
  },
};
// volgorde = die van missions.js: golf 3, de bogen per gebied (sidearcs.js), dan de bogen van gebied 2
export const ZIJDINGEN = Object.freeze({ ...BASE, ...ARC_ITEMS, ...ZIJDINGEN_GEBIED2 });

export const zijdingVoor = (mid) => ZIJDINGEN[mid] || null;
export const zijdingVlag = (mid) => 'aandenken:zij:' + mid;

// Is dit ding al van de speler? heeft is een Set of een functie vlag => bool, net als bij verzameling() in souvenirs.js.
export function zijdingBezit(mid, heeft) {
  const check = typeof heeft === 'function' ? heeft : (v) => !!heeft && heeft.has(v);
  return check(zijdingVlag(mid));
}

// De zijverzameling van een speler: genummerd, met lege plekken (G4). Een lege plek toont alleen het nummer en de soort van de missie niet,
// zodat je niet kunt zien wat je mist tot je het hebt (G6 volgt als de plek bij een nabijheid hoort).
export function zijVerzameling(heeft) {
  const mids = Object.keys(ZIJDINGEN);
  const plekken = mids.map((mid, i) => {
    const d = ZIJDINGEN[mid];
    return zijdingBezit(mid, heeft) ? { nr: i + 1, mid, vol: true, ...d } : { nr: i + 1, mid, vol: false };
  });
  return { n: plekken.filter((p) => p.vol).length, totaal: mids.length, plekken };
}

// De rijen op de uitslagkaart van een zijmissie (omkering en hart), of leeg als de missie geen verhaal heeft.
export function zijRijen(mid) {
  const d = ZIJDINGEN[mid];
  return d ? [['Het bleek', d.omkering], ['Achteraf', d.hart]] : [];
}

// Toekennen bij een echt gehaalde missie: zet de vlag via zet(vlag) en geeft { ding, nieuw } terug; nieuw is false bij een herhaling.
export function zijdingToekennen(mid, heeft, zet) {
  const ding = ZIJDINGEN[mid];
  if (!ding) return { ding: null, nieuw: false };
  if (zijdingBezit(mid, heeft)) return { ding, nieuw: false };
  zet(zijdingVlag(mid));
  return { ding, nieuw: true };
}

// All player-facing text of the interiors (epic Interieurs, #1150): prompts at the spots of use, what the people behind the
// counter say, the closed-door lines. Text only, Dutch, invented names; nothing is voiced. Code in interiors.js reads these.
import { euro } from './geldtekst.js';
export const PROMPT = {
  buit: { label: 'Meenemen', sub: 'Stil, dan merkt niemand het' },
  kopen: { label: 'Kopen', sub: 'Bij de kassa' },
  bestellen: { label: 'Bestellen', sub: 'Aan de bar' },
  kappen: { label: 'Plaatsnemen', sub: 'In de kappersstoel' },
  passen: { label: 'Passen', sub: 'Het pashokje' },
  balie: { label: 'Naar de balie', sub: 'Even vragen' },
  kaars: { label: 'Kaarsje aansteken', sub: 'Een rustig momentje' },
  kaartje: { label: 'Naar het loket', sub: 'Kaartje halen' },
  lezen: { label: 'Boeken inkijken', sub: 'Stil zijn graag' },
  rondkijken: { label: 'Rondkijken', sub: 'Gezellig ingericht' },
  infobord: { label: 'Infobordje lezen', sub: 'Even bijlezen' }, // 28-11: kerken, raadhuizen, borgen, musea en molens
};

export const LOCKED_HOME = ['De deur zit op slot.', 'Niemand thuis. De deur blijft dicht.', 'Aanbellen helpt niet: er is niemand.', 'Op slot, en de gordijnen zijn dicht.'];

// the line of the person at the counter, by kind (a counter, a bar, a desk)
const CLERK = {
  winkel: ['Zoekt u iets bijzonders?', 'Mooi weer, hè? Kijk gerust rond.', 'Alles in de aanbieding vandaag, behalve de dingen die niet in de aanbieding zijn.', 'Pinnen mag. Contant ook. Zolang het maar geen eierballen zijn.'],
  horeca: ['Zegt u het maar.', 'De koffie is warm en de grappen zijn gratis.', 'Gezellig dat u er bent. Zoek maar een plekje.'],
  kantoor: ['Heeft u een afspraak? Nee? Dan heeft u hem nu.', 'De directeur is in een vergadering. Hij is altijd in een vergadering.'],
  publiek: ['Pak een nummertje en neem plaats.', 'U bent bij de verkeerde balie, maar ik help u toch even.', 'Het formulier staat online. Het online formulier staat bij ons.'],
  garage: ['Het kan, maar het kost wat.', 'Dat geluid? Dat hoort zo, zeg ik altijd.'],
  bibliotheek: ['Sst. Maar goed dat u er bent.', 'Boeken mag u twee weken houden. Drie als u lief kijkt.'],
  station: ['Het kaartje kost wat het kost.', 'De trein is er zo. Waarschijnlijk.'],
};
// by variant of a public building (a museum desk talks about the museum)
const CLERK_SUB = {
  museum: ['Een kaartje? De Geit met Gitaar hangt op de eerste verdieping. Of beneden. Hij beweegt.', 'Niet aanraken, ook niet als het mooi is. Zeker niet als het mooi is.', 'Elke dag open en elke dag gratis stil.'],
  bioscoop: ['De film begint zo. Of nu. Of eigenlijk al een kwartier.', 'Popcorn zout of zoet? Zout. Altijd zout.', 'Zaal één is helemaal vol, zaal twee ook. Er is maar één zaal.'],
  school: ['De les is bezig. Zachtjes lopen, graag.', 'Ouders melden zich hier. Leerlingen liever niet.', 'Het schoolplein is van iedereen. De fietsenstalling alleen van de leraren.'],
  ziekenhuis: ['Neemt u plaats. Het duurt even, maar het wordt vast niet erg.', 'Heeft u een afspraak? Dan wacht u hier. Zonder afspraak ook.', 'De koffieautomaat is stuk. Dit is geen grap.'],
};
// r6 (22-11): ook de balies die iets verkopen of vooral wachten hebben eigen regels
CLERK_SUB.hotel = ['Welkom. Uw kamer is klaar. Of bijna. Of een andere kamer.', 'Ontbijt is van zeven tot tien. Meestal tot half elf.', 'Het ontbijtbuffet is gratis als u het niet opeet.'];
CLERK_SUB.brandweer = ['Als het piept, staan we binnen een minuut in de auto.', 'De koffie is hier altijd klaar. Het alarm ook.', 'Rustig aan met de glijpaal, dat is geen speeltuin.'];
CLERK_SUB.politie = ['Zegt u het maar. Is het een aangifte of een klacht over de fietsenstalling?', 'Pak een nummertje. Misdaad is druk deze zomer.', 'Koffie is voor onze eigen mensen. Maar vooruit.'];
CLERK_SUB.apotheek = ['Heeft u een recept? Een pleister kan ook zonder.', 'Even wachten, graag. We tellen de pillen nog een keer.', 'Het medicijn is op, maar de goede raad is gratis.'];
CLERK_SUB.sportschool = ['Een dagkaart? Dan mag u alles, behalve de gewichten die te zwaar zijn.', 'Kluisje zoekt u zelf. De sleutel zoekt u ook zelf.', 'De douche is warm. Meestal.'];
CLERK_SUB.gemeente = ['Heeft u een nummertje? Nee? Dan wordt het er een.', 'Het loket sluit zo. Het sluit altijd zo.', 'Een vergunning? Daarvoor moet u een formulier invullen dat u nog moet aanvragen.'];
CLERK_SUB.werkplaats = ['Het kan, maar het kost wat.', 'Ruitenvloeistof zit in de aanbieding. De rest van de auto niet.', 'Dat geluid? Dat hoort zo, zeg ik altijd.'];
CLERK_SUB.magazijn = ['Alleen voor leveranciers. Maar een rolletje tape kan er nog wel af.', 'De pallets staan waar ze staan. Vraag niet waarom.'];
// 28-11 (alle kerken en belangrijke gebouwen): de balies van het raadhuis, de borg en de aula
CLERK_SUB.raadhuis = ['Heeft u een nummertje? De raadzaal is achter de deur. Zachtjes lopen, de raad slaapt nog.', 'Vergaderen mag. Vergaderen over vergaderen ook.', 'De publieke tribune is vrij. Kaartjes zijn niet nodig, geduld wel.'];
CLERK_SUB.borg = ['Welkom op de borg. De gracht is diep, de muren zijn dik en de rondleiding is rustig.', 'Niet op de stoelen zitten, ook niet als ze er uitnodigend uitzien.', 'De eetzaal is hiernaast. Het eten staat er niet meer, de tafel wel.'];
CLERK_SUB.aula = ['De aula is open. Fluisteren mag, discussiëren ook, maar liever niet tegelijk.', 'Op de achterste bank zit altijd iemand die het al wist.'];
export const clerkLine = (kind, seed, n = 0, sub = null) => { const l = CLERK_SUB[sub] || CLERK[kind] || CLERK.winkel; return l[Math.floor(((seed >>> 0) + n * 7) % l.length)]; };

// walking around in a home: one line per look, by the seed
export const HOME_LOOK = ['Een gezellige kamer met te veel kussens.', 'Er staat een plant die het goed doet. Of nep is.', 'Op de kast staat een foto van een geit met een bos bloemen.', 'Het ruikt hier naar koffie en kruidkoek.', 'De bank heeft een kuil met een vorm: die van iemand die hier vaak zit.'];
// 28-11 (#1162): a home has the mood of its type, and the resident says something when you look around (invented people, no real names).
export const HOME_LOOK_STYLE = {
  rij: ['Een smal rijtjeshuis: alles staat dicht op elkaar, en juist daarom is het gezellig.', 'In de gang staat een fiets. In een rijtjeshuis staat altijd een fiets in de gang.', 'Aan de muur hangt een afvalkalender. Van vorig jaar, maar met liefde bijgehouden.'],
  hoek: ['Een hoekhuis: een raam extra, en dus ook een extra stapel post.', 'De thuiswerkhoek: een bureau, een stapel mappen en een koude kop koffie.'],
  half: ['Dit huis deelt een muur met de buren. Je hoort zachtjes piano, maar niet van wie.', 'Twee onder een kap: één dak, twee huizen en een gezamenlijke mening over de heg.'],
  vrij: ['Een vrijstaand huis met ruimte voor een piano en een eigen mening.', 'Door het raam zie je een tuin met een trampoline die niemand meer gebruikt.', 'In de werkkamer hangt een kaart van de provincie vol punaises.'],
  boerderij: ['Op het fornuis staat een ketel die nooit helemaal koud wordt.', 'Bij de deur staan laarzen met modder van de laatste maaibeurt.', 'In de woonkeuken ruikt het naar koffie, hooi en iets met kruidkoek.'],
  huis: ['Een doorsnee woonkamer, met net iets meer kussens dan nodig.'],
};
export const HOME_TALK = {
  oma: ['"Ga zitten, kind. Of blijf staan, dat mag ook."', '"Koffie? Er is koek. Er is altijd koek."', '"Vroeger liet je de deur open staan. Dat doe ik nog steeds."', '"Je lijkt op iemand, maar ik weet niet meer wie."'],
  boer: ['"De koeien staan er goed bij. Het gras ook, voor wie het ziet."', '"Laarzen uit bij de deur. Dat geldt ook voor de burgemeester."', '"Een kop koffie? Hij is sterk, maar de koeien zijn erger."'],
  bewoner: ['"Rondkijken mag hoor, de deur stond toch al open."', '"Wij zijn hier net komen wonen. Of de buren zijn verhuisd, dat weet ik niet meer."', '"Gezellig, hè? Dat vinden wij ook."', '"Als je een kussen ziet dat je mooi vindt: dat is van de kat."'],
};
// the line of the spot "rondkijken" in a home: the mood of the type, and now and then (odd n) what the resident says. Pure.
export function homeLine(style, residentRole, seed, n = 0) {
  const talk = residentRole && HOME_TALK[residentRole];
  if (talk && n % 2 === 1) return talk[((seed >>> 0) + n) % talk.length];
  const own = HOME_LOOK_STYLE[style] || [];
  const pool = own.length ? own.concat(HOME_LOOK) : HOME_LOOK;
  return pool[((seed >>> 0) + n) % pool.length];
}
export const CHURCH_CANDLE = ['Je steekt een kaarsje aan. Het is even stil.', 'Een kaarsje voor wie het nodig heeft.'];
export const TICKET_LINES = ['Het loket zegt: pin maar, kaartjes zijn er vanaf de volgende missie.', 'Een kaartje naar nergens, die bestaat niet. Het loket probeert het toch.'];
export const LEZEN = ['Je bladert door een boek over de geschiedenis van het veen. Het blijft bij bladeren.', 'Een stripboek over een geit die burgemeester wordt. Je leest de eerste pagina.', 'Een kookboek met alleen aardappelen. Op elke pagina.'];

// what a generic purchase says: {item}, {price}
export const FITTING = ['Je trekt het gordijn dicht. De spiegel is eerlijk, maar de zomer is mild.', 'Het pashokje ruikt naar nieuwe stof. Staat je goed.'];
export const HAIRCUT = ['De kapper pakt de schaar: "Zoals altijd?" Je hebt nog nooit eerder gezeten.', 'Een kwartier later heb je een kapsel dat bij de zomer past.'];
export const BOUGHT = (item, price) => `${item} gekocht voor ${euro(price)}.`;
// Met `money` erbij zegt de melding ook hoeveel je tekortkomt (verfijnronde 22-11), zodat je weet of een extra klusje genoeg is.
export const TOO_POOR = (item, price, money) => {
  const k = Number.isFinite(money) ? Math.ceil(price - money) : 0;
  return `Te weinig geld voor ${item} (${euro(price)})${k > 0 ? `: je mist nog ${euro(k)}` : ''}.`;
};
export const NOT_FOR_SALE = 'Hier valt niets te kopen.';
// #1460: eten bij volle gezondheid wordt niet afgerekend
export const FULL = (item) => `Je zit vol: ${item} hoeft nu niet.`;

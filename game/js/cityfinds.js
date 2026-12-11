// De verstopte eierballen van de stad als verzamelobjecten met een verhaal (G49, besluit eigenaar 11-12): per wijk 3 tot 5,
// elk met een kort verhaaltje of grapje over de plek. Echte plekken, verzonnen tekst, geen echte personen of merken.
// Het Ommeland had die maat al (regioleven.js FINDS: per streek drie vondsten en een geheim, elk met een tekst); de stad had
// dertig naamloze eierballen rond de herkenningspunten en elke vierde buurt. Nu hoort elke eierbal bij een wijk en heeft hij
// zijn eigen titel en tekst; de wijk vol maken telt mee voor de beloningen van G38 (collectrewards.js, bron eierbalwijken).
//
// Opslag: niets nieuws. De id van een eierbal blijft wat hij was (een hash van de oude ankersleutel, `key`), dus een save houdt
// zijn gevonden eierballen. Twee oude ankers lagen ver buiten de stad (Eemshaven, Bourtange); hun eierbal ligt nu in een wijk
// van de stad (`at`), met dezelfde id, zodat wie hem al had hem houdt.
// Puur: geen wereld, geen DOM. achievementtracker.js zet ze neer en toont de kaart. Test: scripts/cityfinds_test.mjs.
// Samen spelen: de eierballen horen bij de save van wie het spel opende (achievementtracker.js); de kaart en de beloning bij
// wie hem vindt.

export const STADSDELEN = ['Binnenstad-Oost', 'Binnenstad-West', 'Zuid', 'Oost', 'Noordoost', 'Noord', 'Noordwest', 'West'];

// key: de oude ankersleutel (l: herkenningspunt, w: buurt), die de id maakt. at: waar hij nu ligt (zonder at: op het anker
// van key). Een herkenningspunt geeft 28 m afstand, een buurt 14 m, zoals altijd.
const E = (key, wijk, title, text, at = null) => ({ key, wijk, title, text, at: at || key });
export const CITY_EGGS = [
  E('l:Martinitoren', 'Binnenstad-Oost', 'Onder de toren', 'De toren staat hier al eeuwen. De eierbal pas sinds vanochtend, maar hij doet alsof hij erbij hoort.'),
  E('l:Martinikerk', 'Binnenstad-Oost', 'Op het muurtje', 'Achter de kerk ligt een eierbal op een servetje. Zelfs een snack let hier op zijn manieren.'),
  E('l:Grote Markt', 'Binnenstad-Oost', 'Op de markt', 'Hij ligt precies waar elke zaterdag iemand zegt dat het vroeger beter was. Hij heeft het allemaal gehoord.'),
  E('l:Forum Groningen', 'Binnenstad-Oost', 'Na de lezing', 'Naast een folder van een lezing die gisteren was. Hij kwam toch, voor de sfeer.'),
  E('l:Prinsentuin', 'Binnenstad-Oost', 'In de strakke tuin', 'Alles hier is netjes geknipt, behalve deze eierbal. De tuinman doet alsof hij hem niet ziet.'),
  E('l:Vismarkt', 'Binnenstad-West', 'Geen vis', 'Op de Vismarkt zegt deze eierbal dat hij een kibbeling is. Niemand gelooft hem.'),
  E('l:Der Aa-kerk', 'Binnenstad-West', 'Even zitten', 'Een eierbal met uitzicht op het water. Er ligt een briefje naast: Ben zo terug.'),
  E('l:Academiegebouw', 'Binnenstad-West', 'Op de trap', 'Deze eierbal promoveert vandaag, op de zesde poging, op een onderzoek naar paneermeel.'),
  E('l:Goudkantoor', 'Binnenstad-West', 'Goudbruin', 'Naast het Goudkantoor ligt iets goudbruins. Geen goud, wel warm, en op een zomeravond is dat ook wat waard.'),
  E('l:Hoofdstation Groningen', 'Zuid', 'De laatste trein', 'Op een bankje bij het station, met een kaartje voor de laatste trein. Hij heeft hem gemist en lijkt er vrede mee te hebben.'),
  E('l:Groninger Museum', 'Zuid', 'Kunst', 'Voor het museum ligt een eierbal op een sokkel van bierviltjes. Mensen maken er foto\'s van. Het is vast kunst.'),
  E('w:Martini Trade Park', 'Zuid', 'Werklunch', 'Tussen de kantoren ligt een eierbal die drie vergaderingen te laat is. Hij noemt het een werklunch.'),
  E('l:Euroborg', 'Zuid', 'Bij het stadion', 'Hij juicht voor wie er wint. Dat scheelt een hoop teleurstelling.'),
  E('w:Schuitenschuiverskwartier', 'Oost', 'Niet te duwen', 'Hier duwden ze vroeger schuiten door het water. Deze eierbal laat zich niet duwen, hij ligt hier prima.'),
  E('w:Damsterkwartier', 'Oost', 'Aan het diep', 'Hij kijkt naar de bootjes op het Damsterdiep. Hij wil er ook een, maar hij weet nog niet hoe sturen moet.'),
  E('w:De Meeuwen', 'Oost', 'Snel zijn', 'Een eierbal in De Meeuwen. Boven hem cirkelt een meeuw met een plan.'),
  E('l:Bouwpakhuis', 'Oost', 'Verkeerd bezorgd', 'Tussen de pallets bij het pakhuis. Volgens de vrachtbrief moet hij naar Zwolle. Hij blijft liever hier.'),
  E('w:Het Blauwe Dorp', 'Noordoost', 'Niet blauw', 'Een eierbal in Het Blauwe Dorp. Hij is niet blauw en wil dat toch even gezegd hebben.'),
  E('w:Florabuurt', 'Noordoost', 'In de bloembak', 'De buurt is naar bloemen vernoemd. De eierbal ligt in een bloembak en doet zijn best om erbij te horen.'),
  E('l:Kardinge', 'Noordoost', 'Vanaf morgen', 'Bij het sportpark ligt een eierbal die vanaf morgen gaat sporten. Dat zegt hij al sinds vorige zomer.'),
  E('l:Noorderplantsoen', 'Noord', 'Op een kleedje', 'In het park, op een kleedje bij de vijver. Hij was hier eerst, zegt hij, nog voor alle studenten.'),
  E('w:Bernoullipleinbuurt', 'Noord', 'Bijna rond', 'Op een plein met de naam van een wiskundige ligt een eierbal. Hij is precies rond. Bijna.'),
  E('w:De Hoogte', 'Noord', 'Net iets hoger', 'In De Hoogte ligt hij net iets hoger dan de stoep. Hoog is het hier niet, maar elk beetje telt.'),
  E('l:Eemshaven', 'Noord', 'Er niet bij geweest', 'Naast een fietsenrek vol fietsen zonder zadel. Hij heeft er niets mee te maken, zegt hij.', 'w:Korrewegwijk'),
  E('l:Winkelcentrum Paddepoel', 'Noordwest', 'De uitgang', 'Bij het winkelcentrum ligt een eierbal die de uitgang niet meer kan vinden. Dat overkomt iedereen hier één keer.'),
  E('w:Oranjewijk', 'Noordwest', 'Tussen de geveltuintjes', 'Netjes tussen twee geveltuintjes. De buren hebben er al een kopje koffie naast gezet.'),
  E('l:Vesting Bourtange', 'Noordwest', 'Aan het zonnen', 'Op een grasveld in Selwerd ligt een eierbal te zonnen. Hij heeft zich ingesmeerd met mosterd, voor de zekerheid.', 'w:Selwerd'),
  E('w:Westerhaven', 'West', 'Wachten op een boot', 'Hij wacht op een boot die niet komt en vindt het wachten eigenlijk het leukste.'),
  E('w:Zeeheldenbuurt', 'West', 'Bijna een zeeheld', 'Deze eierbal wil naar een zeeheld vernoemd worden. Voorlopig heet hij Henk.'),
  E('l:Suikerfabriek', 'West', 'Niet zoet', 'Op het oude fabrieksterrein, waar de suiker vandaan kwam. Hij is niet zoet, maar hij doet zijn best.'),
];

// De id van een eierbal: dezelfde hash als altijd (FNV-1a op de ankersleutel), zodat een save zijn vondsten houdt.
export function eggHash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}
export const eggId = (key) => 'e' + (eggHash(key) % 100000).toString(36);
export const EGG_BY_ID = new Map(CITY_EGGS.map((e) => [eggId(e.key), e]));
export const eggsOfWijk = (wijk) => CITY_EGGS.filter((e) => e.wijk === wijk);

// Het anker van een eierbal op de kaart: { x, y, off } of null als het herkenningspunt of de buurt er niet is.
// meta: map.meta ({ landmarks, neighbourhoodPoints }).
export function eggAnchor(entry, meta) {
  if (!entry || !meta) return null;
  const at = entry.at || entry.key;
  const name = at.slice(2);
  const list = at.startsWith('l:') ? meta.landmarks : meta.neighbourhoodPoints;
  const p = (list || []).find((l) => l && l.name === name && Number.isFinite(l.x) && Number.isFinite(l.y));
  return p ? { x: p.x, y: p.y, off: at.startsWith('l:') ? 28 : 14 } : null;
}

const asSet = (found) => (found instanceof Set ? found : new Set(Array.isArray(found) ? found : []));

// Per wijk: { wijk, found, total }, in de volgorde van STADSDELEN.
export function wijkStand(found) {
  const f = asSet(found);
  return STADSDELEN.map((wijk) => {
    const eggs = eggsOfWijk(wijk);
    return { wijk, found: eggs.filter((e) => f.has(eggId(e.key))).length, total: eggs.length };
  });
}
// Hoeveel wijken al hun eierballen kwijt zijn (de bron eierbalwijken van collectrewards.js).
export const wijkenVol = (found) => wijkStand(found).filter((w) => w.total > 0 && w.found >= w.total).length;

// De kaart bij een vondst. found: de gevonden ids NA deze vondst; total: alle eierballen; pay: wat hij opleverde.
export function eggCard(id, found, { total = CITY_EGGS.length, pay = 0 } = {}) {
  const e = EGG_BY_ID.get(id);
  const f = asSet(found);
  const n = f.size;
  if (!e) return { kicker: `Eierbal ${n}/${total}`, title: 'Eierbal gevonden', body: pay ? `+€${pay}` : '', wijkVol: false };
  const w = wijkStand(f).find((x) => x.wijk === e.wijk);
  const vol = !!w && w.found >= w.total;
  const extra = vol ? ` Alle eierballen van ${e.wijk} gevonden.` : '';
  return {
    kicker: `Eierbal ${n}/${total} · ${e.wijk} ${w ? `${w.found}/${w.total}` : ''}`.trim(),
    title: e.title,
    body: `${e.text}${extra}${pay ? ` (+€${pay})` : ''}`,
    wijkVol: vol,
  };
}

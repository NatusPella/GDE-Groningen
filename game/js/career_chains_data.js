// Loopbaanketens (#1393, 29-11): bij elke stap van de 40-uurinhoud (de voorvoegsels h3x, h4y, h5y, h6x, h7x, h8x, h9y, h10x, h11y, h12y, h13y, h14y,
// h15y, h16y) staat welke LOOPBAAN of RUBRIEK erbij hoort en of de stap HOOFDLIJN is of KETEN.
//   hoofdlijn  verhaalbepalend: de speler speelt de stap altijd (de kennismaking met een loopbaan, een scène die het verhaal draagt).
//   keten      de 'dieper'-verdieping: een dienst of ronde van die loopbaan. De stap wordt in de hoofdlijn overgeslagen zolang de speler niet
//              voor die loopbaan koos 'Dieper de loopbaan in' (chainActive); daarna komt hij in zijn volgorde aan de beurt. 'Alles samen' telt hem mee.
// De stappen zelf (storyarc_*.js) zijn niet gewijzigd: dit is alleen de koppeltabel. Pure data, geen DOM, geen wereld, geen opslag.
// Het gedrag staat in career_chains.js (vlag per speler) en storyarc.js (setChainMode: overslaan en niet 'moot' maken); de uren in scripts/lib/playtime_model.mjs.
//
// Loopbanen (met vakken uit loopbaan.js) en rubrieken (bedrijven en bezig, op verzoek van de eigenaar 29-11 ook onder loopbaan):
//   boer       Landbouw: bieten, balen, melk en het erf.            voetbal  De dorpsclub: trainen, oefenduel en beker.
//   horeca     Soep, feesten en de bar.                              vervoer  Taxi, bus, trein, bezorging en vracht.
//   water      Rondvaart, veer, zeeschip en binnenvaart.             lucht    Heli en vliegtuig (de heli-vluchten van dlx-, 29-11; de heli-missies staan in de hoofdlijn).
//   overig     Bijbanen die bij geen loopbaan horen (kantoor, krant, loket, podium).
//   bedrijven  Een eigen zaak opbouwen of runnen: de snackwagen, de kraam, de boerderij.
//   bezig      Losse lopende activiteiten: verkennen, eierballen en padel.
// Samen spelen: de vlag 'dieper' staat per speler (career_choice_save.js); een gast kiest voor zichzelf en speelt de ketenstappen in zijn eigen verhaal.

export const CHAIN_LOOPBANEN = Object.freeze([
  { id: 'boer', naam: 'Boer', soort: 'loopbaan', vakken: ['landbouw'] },
  { id: 'voetbal', naam: 'Voetbal', soort: 'loopbaan', vakken: [] },
  { id: 'horeca', naam: 'Snackwagen en horeca', soort: 'loopbaan', vakken: ['horeca'] },
  { id: 'vervoer', naam: 'Taxi, bus en trein', soort: 'loopbaan', vakken: ['taxi', 'bus', 'trein', 'bezorg', 'vracht'] },
  { id: 'water', naam: 'Water', soort: 'loopbaan', vakken: ['water'] },
  { id: 'lucht', naam: 'Lucht', soort: 'loopbaan', vakken: ['lucht'] },
  { id: 'overig', naam: 'Overige bijbanen', soort: 'loopbaan', vakken: ['kantoor', 'handhaving', 'podium', 'kermis', 'klus'] },
  { id: 'bedrijven', naam: 'Bedrijven', soort: 'rubriek', vakken: [] },
  { id: 'bezig', naam: 'Bezig', soort: 'rubriek', vakken: ['padel', 'golf', 'hengelen', 'race', 'buiten'] },
  // kwaliteitsronde 0.70 (V1b, tempo): klusjes en ommetjes in het eerste uur en het middenstuk die de hoofdlijn niet meer tegenhouden.
  // alleenVlag: alleen de vlag zet deze keten aan, niet een eerder gespeelde stap (wie de eerste dagen al speelde, kreeg ze verplicht).
  { id: 'klusjes', naam: 'Klusjes en ommetjes', soort: 'rubriek', vakken: [], alleenVlag: true },
]);
export const CHAIN_IDS = Object.freeze(CHAIN_LOOPBANEN.map((l) => l.id));
// loopbanen met rangen (streefrang per ketenstap); de rubrieken en 'overig' hebben geen rang
const RANKED = new Set(['boer', 'voetbal', 'horeca', 'vervoer', 'water', 'lucht']);

const H = 'hoofdlijn', K = 'keten';
// [loopbaan, stap-id, rol, reden], in de volgorde van storyarc.js STEPS (de volgorde in de keten volgt hieruit)
const ROWS = [
  // H3 de stad: de kennismaking per vak blijft hoofdlijn (bezorgen, soep, padel, centrum, eierbal), de rest is verdieping
  ['vervoer', 'h3x-pakketten', H, 'Sjabbe en de eerste bezorgdag: de kennismaking met het vak'],
  ['vervoer', 'h3x-bezorgdag', H, 'eerste echte bezorgronde, rang 2 van de bezorger'],
  ['bezig', 'h3x-padel', H, 'Sjoerd en het eerste potje: een vriend uit het verhaal'],
  ['horeca', 'h3x-soep', H, 'de soepfiets begint hier'],
  ['horeca', 'h3x-soepronde', H, 'eerste horeca-rondes, mijlpaal Een dag bezorgen'],
  ['bezig', 'h3x-verkencentrum', H, 'het centrum leren kennen hoort bij het verhaal van de stad'],
  ['vervoer', 'h3x-dobbe', K, 'aanloop naar de viskist van Dobbe: een extra koeriersdag'],
  ['vervoer', 'h3x-viskist', K, 'koelkist per fiets: extra bezorgrondes'],
  ['bezig', 'h3x-eierbal', H, 'de eerste eierbal vertelt hoe het zoeken werkt'],
  ['overig', 'h3x-krant', K, 'aanloop naar de wijkkrant'],
  ['overig', 'h3x-krantenwijk', K, 'krantenwijk is een losse bijbaan'],
  ['bezig', 'h3x-verkennoord', K, 'extra verkenning: herkenningspunten rond het Noorderplantsoen'],
  ['vervoer', 'h3x-verhuizing', K, 'aanloop naar de verhuisbus'],
  ['vervoer', 'h3x-verhuisbus', K, 'verhuisritten: extra vervoerwerk'],
  ['bezig', 'h3x-verkenoost', K, 'extra verkenning: de oostkant'],
  ['overig', 'h3x-balie', K, 'aanloop naar het studieloket'],
  ['overig', 'h3x-studiebalie', K, 'kantoorwerk achter de balie (vak kantoor)'],
  ['bezig', 'h3x-eierbal2', K, 'tweede eierbal: herhaling van de zoektocht'],
  ['overig', 'h3x-kamerkoning', K, 'aanloop naar de studentenflat'],
  ['overig', 'h3x-kamerdienst', K, 'een dag in de flat: klusbaan'],
  ['bezig', 'h3x-verkenzuid', K, 'extra verkenning: de ring in het zuiden'],
  ['overig', 'h3x-label', K, 'aanloop naar Labelwerk'],
  ['overig', 'h3x-labelwerk', K, 'energielabels: klusbaan'],
  ['bezig', 'h3x-verkenwest', K, 'extra verkenning: de westkant en de singel'],
  ['bezig', 'h3x-verkenpad', K, 'extra verkenning: Paddepoel en omstreken'],
  // Lucht (29-11, storyarc_depth_city_air.js): de keten van de loopbaan Lucht, heli-vluchten vanaf het UMCG; de vliegschool is de kennismaking
  ['lucht', 'dlx-windwijzer', H, 'Gerlof en vliegschool De Windwijzer: de kennismaking met de lucht'],
  ['lucht', 'dlx-vliegles', K, 'de eerste vliegles: twee vluchten met Dijkstra'],
  ['lucht', 'dlx-ambulance', K, 'ambulancevluchten voor de traumaheli'],
  ['lucht', 'dlx-rondvluchten', K, 'rondvluchten boven de stad'],
  ['lucht', 'dlx-luchtfoto', K, 'luchtfotografie voor Hilbrand'],
  ['lucht', 'dlx-spandoek', K, 'het spandoek achter de heli'],
  ['lucht', 'dlx-eindvlucht', K, 'de drie proefvluchten voor het brevet'],
  ['lucht', 'dlx-brevet', K, 'het brevet van De Windwijzer'],
  // H4 het eerste Noorden (Warffum)
  ['bedrijven', 'h4y-markt', K, 'aanloop naar de kraam van Tante Aaltje'],
  ['bedrijven', 'h4y-kraam', K, 'een kraam runnen op de boerenmarkt'],
  ['boer', 'h4y-eieren', K, 'aanloop naar de melkrit van Geesje'],
  ['boer', 'h4y-melk', K, 'melk van de boerderij: landbouw'],
  ['horeca', 'h4y-soep', K, 'soep voor de buren: horeca'],
  // H5 het erf
  ['boer', 'h5y-wieden', K, 'boerenwerk op het erf'],
  ['boer', 'h5y-hooi', K, 'balen hooi: landbouw'],
  ['boer', 'h5y-bieten', K, 'bietenoogst: landbouw'],
  ['bedrijven', 'h5y-kraam', K, 'een kraam op de boerenmarkt: een eigen zaakje'],
  ['bedrijven', 'h5y-erf', K, 'een middag het erf runnen: de boerderij als bedrijf'],
  // H6 het veld (voetbal)
  ['voetbal', 'h6x-training', H, 'de eerste trainingen: de kennismaking met voetbal'],
  ['voetbal', 'h6x-oefenduel', H, 'het eerste oefenduel; Hilbrand komt hier voor het eerst en later terug'],
  ['voetbal', 'h6x-folders', K, 'folders voor de sponsor: bijbaan bij de club'],
  ['voetbal', 'h6x-kantine', K, 'soep voor de kantine: bijbaan bij de club'],
  ['voetbal', 'h6x-bekerduel', K, 'de beker: meer wedstrijden voor wie voetbal verdiept'],
  // H7 de dienst (vervoer)
  ['vervoer', 'h7x-spoor', H, 'Jochem en het eerste perron: de kennismaking met het spoor'],
  ['vervoer', 'h7x-schoolrit', K, 'schoolritten met de bus'],
  ['vervoer', 'h7x-nachttaxi', K, 'nachtritten met de taxi'],
  ['vervoer', 'h7x-lijn', K, 'een volle lijndienst'],
  ['vervoer', 'h7x-dienstrooster', K, 'het volle rooster: de hoogste dienst van de bus'],
  // H8 het water
  ['water', 'h8x-rondvaart', H, 'Noor en Wiebe en de eerste rondvaart: de kennismaking met het water'],
  ['water', 'h8x-tour', K, 'de lange tour'],
  ['water', 'h8x-veer', K, 'veerdienst'],
  ['water', 'h8x-wad', K, 'zeeschip naar het Wad'],
  ['water', 'h8x-binnenvaart', K, 'vrachten door de sluis'],
  // H9 de kust
  ['water', 'h9y-veer', H, 'Hettie en de overtocht: de kust is het verhaal van dit hoofdstuk'],
  ['water', 'h9y-loods', K, 'kustvaarder bij Lauwersoog'],
  ['water', 'h9y-strand', K, 'strandwacht aan de Dollard'],
  ['water', 'h9y-eems', K, 'zeeschip in de Eemshaven'],
  ['water', 'h9y-binnen', K, 'binnenvaarder door de sluis'],
  ['water', 'h9y-rondvaart', K, 'de laatste zomerrondvaart'],
  // H10 de stad reageert
  ['boer', 'h10x-bieten', K, 'bieten op het erf bij Siddeburen'],
  ['boer', 'h10x-balen', K, 'balen op de wagen'],
  ['bedrijven', 'h10x-boerderij', K, 'een dag op het erf runnen'],
  ['bedrijven', 'h10x-stand', H, 'de stand naast de Euroborg: de snackwagen zonder wagen, Sander en Jelle'],
  ['horeca', 'h10x-feest', K, 'het stadsfeest: schenken en serveren'],
  // H11 het recept (de snackwagen opbouwen)
  ['bedrijven', 'h11y-plan', H, 'Oma Trijntje en het ingrediëntenplan: het recept is het verhaal'],
  ['bedrijven', 'h11y-meel', K, 'ingrediënt: meel per balenrit'],
  ['bedrijven', 'h11y-zout', K, 'ingrediënt: zout per veer'],
  ['bedrijven', 'h11y-mosterd', K, 'ingrediënt: mosterd per schip'],
  ['bedrijven', 'h11y-proef', H, 'de proefbak bij Beppe: het recept krijgt vorm'],
  ['bedrijven', 'h11y-koken', K, 'oefenen bij de robotkok'],
  ['bedrijven', 'h11y-serveren', K, 'serveren op het studentenfeest'],
  ['bedrijven', 'h11y-jury', H, 'de jurylijst van mevrouw Hoving'],
  ['bedrijven', 'h11y-brief', H, 'het besluit voor de bakkers'],
  ['bedrijven', 'h11y-vergunning', K, 'stempels voor de eerste standplaats (rondes bij het Loket)'],
  // H12 de plek van de bal
  ['vervoer', 'h12y-bus', K, 'de museumbus'],
  ['overig', 'h12y-bewaking', H, 'Bewaker twee en het koekje: een scène die het plan draagt'],
  ['overig', 'h12y-omroep', H, 'Rikus leest voor: een scène die het plan draagt'],
  ['overig', 'h12y-wolkenhal', K, 'de slagboom van de Wolkenhal: kantoorwerk'],
  ['vervoer', 'h12y-route', K, 'de taxiroute oefenen'],
  ['overig', 'h12y-oogtv', K, 'live bij de radio: podiumwerk'],
  // H13 tot en met H16
  ['boer', 'h13y-balen', K, 'balen voor Hooiland'],
  ['overig', 'h13y-kermis', K, 'de draaimolen: kermiswerk'],
  ['overig', 'h14y-brug', K, 'een brugdienst: handhaving'],
  ['boer', 'h14y-melk', K, 'de melk blijft koud: landbouw'],
  ['horeca', 'h15y-geld', K, 'feestwerk voor Henk: horeca'],
  ['bedrijven', 'h15y-stoelen', K, 'stoelen en kraam voor Beppe'],
  ['overig', 'h15y-loket', K, 'bezwaar bij het Loket: kantoorwerk'],
  ['overig', 'h15y-zitting', K, 'de bode van de rechtbank: handhaving'],
  ['vervoer', 'h15y-uitnodigingen', K, 'uitnodigingen rondbrengen: bezorgen'],
  ['vervoer', 'h15y-nachttaxi', K, 'terug van het feest: nachttaxi'],
  ['boer', 'h16y-suiker', K, 'de laatste bieten: landbouw'],
  ['vervoer', 'h16y-school', K, 'alle kinderen naar het Ontzet: schoolrit'],
  // V1b (kwaliteitsronde 0.70, tempo van het verhaal): de klusjes tussen M01 en M02 en de klus- en verkenstappen tussen M05 en M12 zijn
  // een vrije keuze. De bijbaan, de dienst of de verkenning zelf staat gewoon op de kaart en in Te doen; de verhaalstap eromheen houdt
  // de hoofdlijn niet meer tegen. Een reisscène die alleen de klus aankondigt gaat mee (bakkie, stempelkaart, Wassink). Scènes die het
  // verhaal of een personage dragen (Sjabbe, de melkscène, de megafoon, het rooster) blijven hoofdlijn.
  ['klusjes', 'h1x-bakkie', K, 'kondigt alleen de verhuisrit met het bakkie aan'],
  ['klusjes', 'h1x-bakkierit', K, 'verhuisrondes: een bijbaan, geen verhaal'],
  ['klusjes', 'h1x-kopieer', K, 'bezorgrondes voor Sjabbe na de kopieermachine (N1 blijft)'],
  ['klusjes', 'h1x-verken', K, 'vrije verkenning rond Beppe'],
  ['klusjes', 'h2x-slalom', K, 'fietsen opruimen bij het depot: een bijbaan'],
  ['klusjes', 'h2x-stempel', K, 'kondigt alleen de stempelroute aan'],
  ['klusjes', 'h2x-route', K, 'vrije verkenning langs kerken en torens'],
  ['klusjes', 'h4x-melkwerk', K, 'twee rondes boerenwerk (de melkscène blijft)'],
  ['klusjes', 'h4x-dorpen', K, 'vrije verkenning van Warffum en Usquert'],
  ['klusjes', 'h5d-rond', K, 'vrije verkenning rond het erf'],
  ['klusjes', 'h6d-baflo', K, 'vrije verkenning rond Baflo'],
  ['klusjes', 'd7x-wassink', K, 'kondigt alleen de busritten voor mevrouw Wassink aan'],
  ['klusjes', 'd7x-wassinkrit', K, 'busritten: een bijbaan'],
  ['klusjes', 'd7x-koffie', K, 'bezorgrondes met de koffiekan: een bijbaan'],
  ['klusjes', 'd7x-noodlijn', K, 'twee busritten volgens het nieuwe rooster (het rooster blijft)'],
  ['klusjes', 'd8x-vaart', K, 'twee vrachten door de sluis: een bijbaan'],
  ['klusjes', 'd8x-reitdiep', K, 'vrije verkenning langs het Reitdiep'],
];

const byLoopbaan = {};
for (const id of CHAIN_IDS) byLoopbaan[id] = [];
for (const [lb, id, rol, reden] of ROWS) byLoopbaan[lb].push({ id, rol, reden });

export const CHAIN_STEPS = {};
for (const lb of CHAIN_IDS) {
  const rows = byLoopbaan[lb];
  const nK = rows.filter((r) => r.rol === K).length;
  let j = 0;
  rows.forEach((r, i) => {
    // streefrang: de kennismaking is rang 1; daarna loopt de rang over de ketenstappen op van 2 tot en met 6 (het laatste rangmoment van de keten)
    let rang = null;
    if (RANKED.has(lb)) { rang = r.rol === H ? 1 : Math.min(6, 2 + Math.floor((j * 4) / Math.max(1, nK - 1))); if (r.rol === K) j++; }
    CHAIN_STEPS[r.id] = Object.freeze({ id: r.id, loopbaan: lb, rol: r.rol, volgorde: i + 1, rang, reden: r.reden });
  });
}
Object.freeze(CHAIN_STEPS);

export const chainEntry = (id) => CHAIN_STEPS[id] || null;
// is dit een ketenstap (een 'dieper'-stap die in de hoofdlijn wordt overgeslagen)?
export const isChainStep = (id) => !!CHAIN_STEPS[id] && CHAIN_STEPS[id].rol === K;
export const chainLoopbaanOf = (id) => (CHAIN_STEPS[id] ? CHAIN_STEPS[id].loopbaan : null);
// de stappen van een loopbaan in hun volgorde; standaard alleen de ketenstappen (de verdieping), met { alles: true } ook de hoofdlijnstappen
export function chainSteps(loopbaan, { alles = false } = {}) {
  return Object.values(CHAIN_STEPS).filter((e) => e.loopbaan === loopbaan && (alles || e.rol === K)).sort((a, b) => a.volgorde - b.volgorde).map((e) => e.id);
}
// de klusjes van V1b: geen loopbaan, geen voorvoegsel; de test legt ze naast de u40-stappen
export const TEMPO_OPTIONAL = Object.freeze(ROWS.filter((r) => r[0] === 'klusjes').map((r) => r[1]));
// zet alleen de vlag deze keten aan (en niet een eerder gespeelde stap)?
export const chainFlagOnly = (loopbaan) => !!(CHAIN_LOOPBANEN.find((l) => l.id === loopbaan) || {}).alleenVlag;
// welke ketenloopbaan hoort bij een vak (loopbaan.js VAKKEN) of bij 'voetbal'; een onbekend vak is overig
export function chainOfVak(vak) {
  if (vak === 'voetbal') return 'voetbal';
  const l = CHAIN_LOOPBANEN.find((x) => x.vakken.includes(vak));
  return l ? l.id : 'overig';
}
// de ketens met minstens één ketenstap (voor het Overzicht: alleen wat er te verdiepen valt)
export const chainsWithSteps = () => CHAIN_IDS.filter((id) => chainSteps(id).length > 0);

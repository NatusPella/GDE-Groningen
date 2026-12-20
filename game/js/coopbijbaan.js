// Samen spelen (#452): bijbanen samen doen. Eén kader voor alle banen, met een regel per baantype in BIJBAAN_REGELS.
// De baan draait op de wereld van de host (sidejobs.js); wat elke speler ervan merkt:
//  1. Iedereen kan een bijbaan starten. Een gast staat bij het startpunt en drukt E: dat is een verzoek aan de host, die de baan start
//     (zelfde regels als bij de host zelf: niet met de politie achter je aan, niet midden in een missie, niet twee banen tegelijk).
//  2. Bij het begin van een baan krijgt elke andere speler "Meedoen?" (J of N, 20 seconden). Geen antwoord is nee. Halverwege een ronde
//     stapt niemand in: wie later komt of niet antwoordde, kijkt mee en krijgt na de ronde een tweede kans (de vraag opnieuw, voor de
//     volgende ronde; kwaliteitsronde 0.70, gelijk aan S3). Een eigen N blijft een N. Wie de baan startte doet altijd mee.
//  3. Iedereen ziet het doel, de voortgang en de marker van de baan (de host stuurt ze ongeveer twee keer per seconde mee).
//  4. Een meespeler helpt zinnig, volgens de tabel: passagier in het voertuig (taxi), tweede bezorger die zelf ophaalt en afgeeft
//     (bezorger), helper die kranten gooit (krantenwijk), bijrijder die meerijdt en laadt en lost (vracht). De host blijft de
//     bestuurder van het voertuig van de baan; een bijrijder zit naast hem en bestuurt niet (coopbestuur.js).
//  5. Elke meespelende speler krijgt bij elke afgeronde ronde de VOLLEDIGE beloning in zijn eigen portemonnee en loopbaan, zonder
//     samenwerkingsbonus en zonder te delen. De gebeurtenis heeft een vaste id (coopbeloning.js), dus een bericht dat twee keer
//     aankomt betaalt één keer. Wie wegvalt houdt wat hij al kreeg en krijgt daarna niets meer; er gaat niets verloren.
// De berichten zijn gewone JSON-gebeurtenissen (k 'bijbaan' van de host, k 'bijbaangast' van een gast): PROTO en CODEC_VERSION blijven 2.
// Pure logica waar het kan (scripts/coop/bijbaan_test.mjs); de koppeling met het net staat onderaan, net als in multiplayerwedstrijd.js.
import { gebeurtenisId, maakBoekhouding } from './coopbeloning.js';
import { lichaamVan } from './coopbestuur.js';
import { verbondenGasten, spelerNaam } from './multiplayerwedstrijd.js';
import { hoofdspeler } from './spelersregister.js';
import { yardPath, yardText } from './farmyardwork.js';
import { klokFactorVan, klokDt } from './bijbaanklok.js'; // Meer tijd: ook de klok die de gast zelf toont

export const UITNODIGING_S = 20;   // seconden om J of N te zeggen (20 s, kwaliteitsronde 0.70: gelijk aan Meedoen bij een opdracht, coopmeedoen.js)
export const ACTIE_WACHT_S = 0.35; // een gast mag hooguit zo vaak een hulpactie (een worp) doen
export const DOEL_S = 0.5;         // zo vaak gaat het doel van de baan naar de anderen
export const MAX_REWARD_PER_RONDE = 100000;

const fin = (x) => Number.isFinite(x);
const tekst = (s, n) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f<>]/g, '').slice(0, n) : '');

// De regel per baantype. rol: wat je bent; hulp: wat je doet (wordt getoond); positie: je plek telt mee bij ophalen en afgeven;
// actie: E doet iets in de baan (de host rekent het uit vanaf jouw plek).
export const BIJBAAN_REGELS = {
  taxi: { rol: 'passagier', hulp: 'Stap met {E} in de taxi en rijd mee. Elke rit levert jou ook het volle loon op.', positie: false, actie: false },
  nachtbezorger: { rol: 'tweede bezorger', hulp: 'Loop naar de zaak en haal samen op. Met meer bezorgers zijn er meer adressen: wie er het eerst staat geeft af.', positie: true, actie: false }, // G42: de nachtdienst, zelfde rol
  bezorger: { rol: 'tweede bezorger', hulp: 'Loop naar de zaak en haal samen op. Met meer bezorgers zijn er meer adressen: wie er het eerst staat geeft af.', positie: true, actie: false },
  krantenwijk: { rol: 'helper', hulp: 'Loop mee en gooi kranten met {E} naar de brievenbussen. De stapel is gedeeld.', positie: true, actie: true },
  vracht: { rol: 'bijrijder', hulp: 'Rijd mee in de truck van de chauffeur en help met {E} bij laden en lossen. De chauffeur rijdt.', positie: false, actie: true },
  // #683: drie banen waar een meespeler als passagier of tweede jurylid meedoet en de volle beloning deelt.
  rondvaart: { rol: 'passagier', hulp: 'Stap met {E} aan boord van de rondvaartboot en vaar mee; je hoort het verhaal en deelt de fooi.', positie: false, actie: false },
  // #819: de ontspannen tour (zonder tijdsdruk) is een rustige passagiersrol; de fooi wordt gedeeld.
  rondvaarttour: { rol: 'passagier', hulp: 'Stap met {E} aan boord van de ontspannen rondvaart en vaar mee; de fooi wordt gedeeld.', positie: false, actie: false },
  // W6 (#1376): De Drie Zusters. De stuurman is wie het spel opende; een gast is bemanning: aan de kade helpt E bij het laden en lossen (dekhulp),
  // onder het varen vertelt E iets (gids, extra fooi voor iedereen). Valt de stuurman weg van het roer, dan ligt het schip voor anker.
  binnenvaart: { rol: 'bemanning', hulp: 'Stap met {E} aan boord van De Drie Zusters: aan de kade help je met {E} bij het laden en lossen, onder het varen vertel je met {E} iets over het kanaal. De schipper aan het roer vaart.', positie: false, actie: true },
  veerdienst: { rol: 'passagier', hulp: 'Stap met {E} aan boord van de veerboot en vaar mee; elke overtocht levert jou ook het volle loon op.', positie: false, actie: false },
  rechtbank: { rol: 'tweede jurylid', hulp: 'Zit in de jury: je ziet de zaak mee, deelt de vergoeding en één fout antwoord wordt door de jury vergeven.', positie: false, actie: false },
  // #683: de vijf banen uit het groeipad, elk met een eigen E-hulp (vanaf de grond of vanuit het voertuig).
  cabaret: { rol: 'mede-optreder', hulp: 'Roep met {E} op de maat mee met de cabaretier: samen krijg je meer applaus en een hogere fooi.', positie: true, actie: true },
  loket: { rol: 'tweede balie', hulp: 'Help met {E} aan de tweede balie: elke klant die je overneemt is extra fooi voor jullie beiden.', positie: true, actie: true },
  snackoverlast: { rol: 'handhaver', hulp: 'Loop mee en help met {E}: je fluit de groep tot bedaren en dat levert een extra fooi op.', positie: true, actie: true },
  tjalke: { rol: 'bemanning', hulp: 'Zit naast de chauffeur en help met {E} met de kaart en de route; elke hulp maakt de rit meer waard.', positie: false, actie: true },
  // het bijbanenpakket van 22-11: drie banen te voet met een E-hulp (extra fooi, bijbaanhulp.js); de vismarktkoerier blijft in het eigen spel
  studentenfeest: { rol: 'tweede barkeeper', hulp: 'Loop mee naar de bar en help met {E}: je schenkt mee en dat levert een extra fooi op voor jullie beiden.', positie: true, actie: true },
  snackwagen: { rol: 'tweede frituurder', hulp: 'Sta naast het luik. Is er een snack goudbruin die de klant nog nodig heeft, schep hem dan met {E} uit het vet: sneller klaar en een extra fooi voor jullie beiden.', positie: true, actie: true, alleenBijHulp: true }, // G42
  marktkraam: { rol: 'kraamhulp', hulp: 'Loop mee naar de kraam en help met {E}: je pakt de zakjes aan en dat levert een extra fooi op voor jullie beiden.', positie: true, actie: true },
  toeristengids: { rol: 'mede-gids', hulp: 'Loop mee met de groep en help met {E}: je vult het verhaal aan en dat levert een extra fooi op voor jullie beiden.', positie: true, actie: true },
  bietenoogst: { rol: 'helper', hulp: 'Help met {E} op de akker: je trekt bieten los en laadt mee; elke hulp geeft extra loon.', positie: true, actie: true },
  // bijbanen op het land (sidejob_farmchores.js, besluit eigenaar 11-12): elk een E-hulp met een fooi voor iedereen die meedoet
  hooien: { rol: 'hooivorkhulp', hulp: 'Loop of rijd mee met de trekker. Blijft er hooi naast het zwad liggen, steek het dan met {E} op met de hooivork: een extra fooi.', positie: true, actie: true, alleenBijHulp: true },
  melken: { rol: 'tweede melker', hulp: 'Loop mee naar de koeien in de wei en neem met {E} een koe over die nog niet gemolken is: een extra fooi voor jullie beiden.', positie: true, actie: true, alleenBijHulp: true },
  fruitplukken: { rol: 'tweede plukker', hulp: 'Loop mee de boomgaard in. Sta je bij een boom met rood fruit, pluk dan met {E} mee in de kist: een extra fooi.', positie: true, actie: true, alleenBijHulp: true },
  // kwaliteitsronde 0.70 (#1481): de zes ritten van sidejob_bijbaan.js, met één gedeelde hulp (bijbaanregels.js kanHelpen en helpen)
  balenrit: { rol: 'bijrijder', hulp: 'Rijd mee op de trekker. Staat hij stil, zet dan met {E} de balen vast met spanbanden: een tijd lang schuiven ze minder in de bochten.', positie: false, actie: true },
  melkrit: { rol: 'bijrijder', hulp: 'Rijd mee in de melkwagen. Bij een boerderij koppel je met {E} de slang aan: het pompen gaat twee keer zo snel en de tank koelt wat af.', positie: false, actie: true },
  schoolrit: { rol: 'begeleider', hulp: 'Rijd mee in de studentenbus. Bij een halte help je met {E} de studenten instappen: sneller weg en een extra fooi.', positie: false, actie: true },
  berging: { rol: 'bijrijder', hulp: 'Rijd mee in de sleepwagen. Bij het wrak haak je met {E} mee aan: dan hangt hij er in de helft van de tijd aan.', positie: false, actie: true },
  taxinacht: { rol: 'passagier', hulp: 'Stap met {E} in de nachttaxi en rijd mee. Elke rit levert jou ook het volle loon op.', positie: false, actie: false },
  fietssoep: { rol: 'tweede koerier', hulp: 'Pak een fiets en bezorg mee: wie het eerst bij de deur staat, geeft de soep af.', positie: true, actie: false },
  // kwaliteitsronde 0.70, S4b (#1481): de rest van de rijdende en sjouwende banen.
  // gastStart: false = alleen wie het spel opende start deze baan (alleen de boerderij: het loonwerk is van het erf van wie het spel opende; de bussen zijn sinds #1565
  // voor elke speler te starten, een gast kiest ze bij het bord of de halte); een gast doet mee als de ander begint. alleenBijHulp: een rol te voet die met E iets oppakt, claimt E alleen als de
  // baan zegt dat er nu iets te doen is (view().help), zodat E in de rit gewoon instappen blijft.
  // betaaltZelf: de baan geeft bij complete() zelf mee wie loon krijgt (coopSlots: wie echt aan boord zat); het rondeloon gaat één keer
  // via de regel en niet nog eens via coopDeel (geen dubbel loon).
  // G17 (#1460): lijn 3 heeft nu ook een taak voor de gast: bij een halte helpt hij de reizigers instappen (sidejob_bus.js helperActie).
  bus: { rol: 'hulpje', hulp: 'Stap in de bus van lijn 3 en rijd het rondje mee. Bij een halte help je met {E} de reizigers instappen: de bus is sneller weg en er komt een fooi bij. Wie aan het eind van het rondje aan boord zit, krijgt het volle loon.', positie: false, actie: true, betaaltZelf: true },
  lijn: { rol: 'hulpje', hulp: 'Stap in de streekbus voordat hij vertrekt: jij doet de deuren met {O} en de kaartjes met {E}. Per halte en per rit krijg je het volle loon.', positie: false, actie: false, betaaltZelf: true },
  boerderij: { rol: 'bijrijder', hulp: 'Rijd mee op de trekker. Op de akker stel je met {E} de machine bij (een ruimere rij), bij het laden laad je met {E} mee. Je krijgt loonwerk per ronde.', positie: false, actie: true, gastStart: false },
  suikerbieten: { rol: 'bijrijder', hulp: 'Rijd mee in de bietentruck. Bij de hoop laad je met {E} mee: de kar is twee keer zo snel vol en er gaat een zeil over de bieten.', positie: false, actie: true },
  museumbus: { rol: 'rondleider', hulp: 'Rijd mee in de museumbus. Bij een stop vertel je met {E} over de bus: de foto is sneller klaar en de conservator geeft een fooi.', positie: false, actie: true },
  verhuizing: { rol: 'tweede sjouwer', hulp: 'Sjouw mee: pak met {E} iets bij de oude deur en loop ermee naar het busje; bij het nieuwe adres pak je met {E} iets uit het busje en loop je naar de deur. Onderweg rijd je mee.', positie: true, actie: true, alleenBijHulp: true },
  vismarktkoerier: { rol: 'tweede koerier', hulp: 'Pak een fiets en bezorg mee: wie het eerst bij het restaurant staat, geeft de vis af.', positie: true, actie: false },
  zeeschipwad: { rol: 'bootsman', hulp: 'Ga met {E} aan boord. Bij de boei meld je met {E} "boei vrij" (uitkijk), bij de kade gooi je met {E} de trossen vast (bootsman): korter aanleggen en een fooi.', positie: false, actie: true },
  // G11 (#1460): de stadsritten zonder rol krijgen er een, met de stophulp uit stadmissies.js (sidejob_stad.js helperActie).
  herstelploeg: { rol: 'tweede ploeglid', hulp: 'Rijd mee in de bestelbus. Bij elk dorpshuis schenk je met {E} koffie en luister je mee: het dorp is sneller gerust en de voorman geeft een fooi.', positie: false, actie: true },
  oogtv: { rol: 'camerahulp', hulp: 'Rijd mee in de camerabus. Op elke plek richt je met {E} de camera: het beeld is sneller scherp en de verslaggever geeft een fooi.', positie: false, actie: true },
  vandermeden: { rol: 'sjouwer', hulp: 'Rijd mee in de bestelbus. Bij de poort draag je met {E} de kussens zacht naar binnen: de portier knikt sneller en de kliniek geeft een fooi.', positie: false, actie: true },
  schouwburg: { rol: 'geluidsman', hulp: 'Rijd mee in de geluidswagen. Bij elke hoek zet je met {E} het geluid goed: de grap landt sneller en de cabaretier geeft een fooi.', positie: false, actie: true },
  bernardrit: { rol: 'luisteraar', hulp: 'Rijd mee met het karretje. Bij elk bankje luister je met {E} mee met Bernhard: het verhaal is sneller verteld en hij geeft een fooi.', positie: false, actie: true },
  fietsdepot: { rol: 'tweede handhaver', hulp: 'Loop mee langs de fietsen. Komt er een boze eigenaar aan, ga dan bij hem staan en kalmeer hem met {E}: hij laat de fiets gaan en Ria geeft een fooi.', positie: true, actie: true, alleenBijHulp: true },
  boa: { rol: 'tweede BOA', hulp: 'Loop mee naar de overtreder. Ligt de zaak open, lees dan met {E} mee in het wetboek: het goede bedrag licht op en er komt een fooi bij.', positie: true, actie: true, alleenBijHulp: true },
  // G17 (#1460): de paneelbanen van bijbaanregels.js. Een tweede strandwacht fluit bij de zwemmer, een tweede kassa helpt de rij naar binnen,
  // een tweede brugwachter wijst de auto's een omweg (sidejob_paneel.js helperActie). E claimt de baan alleen als er nu iets te helpen is.
  strandpost: { rol: 'tweede strandwacht', hulp: 'Kijk mee langs het strand. Bij een oproep ga je naar de zwemmer en fluit je met {E}: hij is geholpen en er komt een fooi bij.', positie: true, actie: true, alleenBijHulp: true },
  kermisdraai: { rol: 'tweede kassa', hulp: 'Sta bij de attractie. Komt de volgende groep binnen, help de rij dan met {E} naar binnen: de rij is blijer en er komt een fooi bij.', positie: true, actie: true, alleenBijHulp: true },
  brugdienst: { rol: 'tweede brugwachter', hulp: 'Sta bij de brug. Staat hij open en wacht er een lange rij auto\'s, wijs ze dan met {E} een omweg: minder klachten en een fooi.', positie: true, actie: true, alleenBijHulp: true },
  telefoonrave: { rol: 'tweede geluidsman', hulp: 'Loop mee naar de mengtafel in het Telefoonhuis. Staat het geluid te hard, praat dan met {E} de buren om: de klacht blijft uit en de organisator geeft een fooi.', positie: true, actie: true, alleenBijHulp: true },
  zeeschipeems: { rol: 'bootsman', hulp: 'Ga met {E} aan boord. Bij de boei meld je met {E} "boei vrij" (uitkijk), bij de kade gooi je met {E} de trossen vast (bootsman): korter aanleggen en een fooi.', positie: false, actie: true },
};
// De kantoorklussen (sidejob_keuze.js): één factory met een tweede balie die met E een klant overneemt (extra fooi, bijbaanhulp.js).
// Het loket stond er al; de andere negen krijgen dezelfde regel (S4b, #1481). De helper moet bij de bezoeker staan (sidejob_keuze.js).
export const KANTOOR_IDS = ['studiestaat', 'vigilantia', 'promotie', 'kamerkoning', 'wolkenhal', 'helix', 'niemeyer', 'bernard', 'energielabel'];
for (const id of KANTOOR_IDS) {
  BIJBAAN_REGELS[id] = { rol: 'collega', hulp: 'Loop mee naar de bezoeker en help met {E} als de vragen komen: je neemt een klant over en dat levert een extra fooi op voor jullie beiden.', positie: true, actie: true };
}
export const bijbaanMetCoop = (id) => Object.prototype.hasOwnProperty.call(BIJBAAN_REGELS, id);
// Mag een gast deze baan zelf starten? Alleen een baan met een regel, en niet als die regel gastStart: false zegt.
export const gastMagStarten = (id) => bijbaanMetCoop(id) && BIJBAAN_REGELS[id].gastStart !== false;

export const BIJBAAN_TEKST = {
  wacht: (naam, label) => `${naam} wil ${label} starten. Je vraagt de ander de baan te starten.`,
  gevraagd: (label) => `Je vraagt ${label} te starten.`,
  bezig: 'Er loopt al een bijbaan.',
  nietGedeeld: 'Deze bijbaan doe je alleen in je eigen spel.',
  alleenEigenSpel: 'Alleen bij wie het spel opende; doe intussen je eigen ding.', // #819
  alleenOpener: (label) => `${label} start wie het spel opende. Begint die, dan doe je mee.`, // S4b: gastStart false
  hostStart: (naam, label) => `${naam} begon ${label}. Doe je mee? {J} = ja, {N} = nee.`,
  hostNee: 'Je doet niet mee: je krijgt geen loon voor deze baan.',
  wedstrijd: 'Er loopt al een wedstrijd. Wacht of doe mee.',
  nee: 'Je doet niet mee: je kijkt mee tot de volgende baan.',
  ja: (label, hulp) => `Je doet mee met ${label}. ${hulp}`,
  laat: (label) => `${label} loopt al: je kijkt mee en na deze ronde krijg je de vraag opnieuw.`,
  eindOk: 'De baan is klaar.',
  eindStop: 'De baan is gestopt.',
};

// ---------------------------------------------------------------- de toestand bij de host (pure functies)

export function maakBijbaan(owner = 0) {
  return { owner, id: null, label: '', teller: 0, ronde: 0, keuze: {}, stil: {}, rest: 0, gesloten: true, weg: {}, wie: '', boek: maakBoekhouding(), sessie: Math.random().toString(36).slice(2, 8), tDoel: 0, laatsteDoel: '', laatsteActie: {} };
}
export const actief = (st) => !!st && !!st.id;

// Elke speler heeft zijn eigen baan (#492): de host op plek 0, elke gast op zijn eigen plek.
// n.bijbanen is het register; n.bijbaan blijft de alias voor de baan van de host, zodat de
// bestaande lezers (en de tests) precies doen wat ze deden.
export function bijbaanStaat(n, owner = 0) {
  const s = Number.isInteger(owner) && owner > 0 ? owner : 0;
  if (!n.bijbanen) n.bijbanen = {};
  if (!n.bijbanen[s]) n.bijbanen[s] = maakBijbaan(s);
  if (s === 0) n.bijbaan = n.bijbanen[0];
  return n.bijbanen[s];
}
// De baan van een speler zonder er een aan te maken (null als die er niet is).
export function staatVan(n, owner = 0) {
  const s = Number.isInteger(owner) && owner > 0 ? owner : 0;
  if (n && n.bijbanen && n.bijbanen[s]) return n.bijbanen[s];
  return s === 0 && n && n.bijbaan ? n.bijbaan : null;
}
// Heeft deze speler al een baan (de zijne of die van een ander waar hij aan meedoet)?
const bezetInBaan = (n, slot) => {
  if (!n || !n.bijbanen) return false;
  for (const st of Object.values(n.bijbanen)) {
    if (!actief(st)) continue;
    if (st.owner === slot || st.keuze[slot] === 'ja') return true;
  }
  return false;
};

// Een baan begint. gasten = de verbonden gasten (plekken), starter = de gast die erom vroeg (of null: de host begon). Geeft de uitnodigingen
// [{ slot }] terug voor wie nog moet antwoorden; de starter doet altijd mee. hostMag: vraagt de baan ook de host (J of N)? Bij een eigen
// baan van een gast die start terwijl de host zelf al aan het werk is, niet: dan telt de host meteen als nee (#492).
export function beginBijbaan(st, id, label, gasten, starter = null, wie = '', hostMag = true) {
  st.id = id; st.label = tekst(label, 60); st.teller++; st.ronde = 0; st.keuze = {}; st.stil = {}; st.weg = {}; st.wie = tekst(wie, 24); st.laatsteActie = {};
  st.gesloten = false; st.rest = UITNODIGING_S;
  const uit = [];
  for (const s of gasten) {
    if (!(s >= 1)) continue;
    if (s === starter) { st.keuze[s] = 'ja'; continue; }
    st.keuze[s] = 'wacht'; uit.push({ slot: s });
  }
  if (starter != null) st.keuze[0] = hostMag ? 'wacht' : 'nee'; // een gast startte de baan: ook de host kiest of hij meedoet (J of N; geen antwoord is nee)
  if (!Object.values(st.keuze).includes('wacht')) st.gesloten = true;
  return uit;
}
// Doet de host mee? Bij een baan die hij zelf startte altijd; bij het verzoek van een gast alleen als hij J zei. Wie niet meedoet krijgt
// geen loon en geen loopbaanpunten; de baan draait wel op zijn wereld (bestuurder van de taxi, het spoor van de bezorger: dat blijft zijn lichaam).
export const hostMeeBijbaan = (st) => !actief(st) || st.keuze[0] === undefined || st.keuze[0] === 'ja';
export function eindeBijbaan(st) { st.id = null; st.label = ''; st.keuze = {}; st.stil = {}; st.weg = {}; st.gesloten = true; st.rest = 0; st.wie = ''; st.laatsteDoel = ''; }

// Het antwoord van een gast. Alleen wie nog moet antwoorden en binnen de tijd; daarna (geen late instap) verandert er niets.
export function antwoordBijbaan(st, slot, ja) {
  if (!actief(st) || st.gesloten || st.keuze[slot] !== 'wacht') return false;
  st.keuze[slot] = ja ? 'ja' : 'nee';
  if (st.stil) delete st.stil[slot]; // een eigen antwoord: geen tweede kans meer nodig (een eigen N blijft een N)
  if (!Object.values(st.keuze).includes('wacht')) st.gesloten = true;
  return true;
}
// Tijd verstrijkt en wie wegvalt telt niet meer mee. Geeft de plekken die nu op nee staan omdat ze niet antwoordden.
export function tikBijbaan(st, dt, verbonden) {
  const af = [];
  if (!actief(st)) return af;
  for (const s of Object.keys(st.keuze).map(Number)) {
    if (s > 0 && !verbonden.has(s)) { verlaatBijbaan(st, s); if (st.keuze[s] === 'wacht') { st.keuze[s] = 'nee'; af.push(s); } if (st.stil) delete st.stil[s]; }
  }
  if (!st.gesloten) {
    st.rest -= dt;
    if (st.rest <= 0) { st.rest = 0; st.gesloten = true; }
    if (!Object.values(st.keuze).includes('wacht')) st.gesloten = true;
  }
  if (st.gesloten) for (const s of Object.keys(st.keuze).map(Number)) if (st.keuze[s] === 'wacht') { st.keuze[s] = 'nee'; (st.stil || (st.stil = {}))[s] = true; if (s > 0) af.push(s); } // geen antwoord is nee (de host hoort het niet via het net); stil: tweede kans na de ronde
  return af;
}
// Een speler valt weg (verbinding kwijt of weg): hij doet voor de rest van deze baan niet meer mee en houdt wat hij al kreeg.
export function verlaatBijbaan(st, slot) { if (actief(st) && st.keuze[slot] === 'ja') { st.weg[slot] = true; return true; } return false; }
// Wie speelt mee: ja gezegd, verbonden en niet weggevallen.
export function deelnemers(st, verbonden) {
  if (!actief(st)) return [];
  return Object.keys(st.keuze).map(Number).filter((s) => st.keuze[s] === 'ja' && !st.weg[s] && verbonden.has(s)).sort((a, b) => a - b);
}
// Een gast sluit aan terwijl de baan loopt: geen late instap, hij kijkt mee. Geeft true als er een baan loopt.
export const laatBijbaan = (st, slot) => { if (!actief(st) || st.keuze[slot] === 'ja' || st.keuze[slot] === 'nee') return false; st.keuze[slot] = 'nee'; (st.stil || (st.stil = {}))[slot] = true; return true; };
// De tweede kans (kwaliteitsronde 0.70, zoals coopmeedoen.js tweedeKans): na een afgeronde ronde krijgt wie niet antwoordde of later aansloot de
// vraag opnieuw, voor de volgende ronde. Een eigen N blijft een N; wie wegviel wordt niet gevraagd. Geeft de plekken die nu weer kiezen.
export function tweedeKansBijbaan(st, verbonden = null) {
  if (!actief(st) || !st.stil) return [];
  const uit = [];
  for (const s of Object.keys(st.stil).map(Number)) {
    if (st.keuze[s] !== 'nee' || st.weg[s] || (s > 0 && verbonden && !verbonden.has(s))) { delete st.stil[s]; continue; }
    st.keuze[s] = 'wacht'; delete st.stil[s]; uit.push(s);
  }
  if (uit.length) { st.gesloten = false; st.rest = UITNODIGING_S; }
  return uit.sort((a, b) => a - b);
}

// De volledige beloning voor één afgeronde ronde: iedereen die meespeelt krijgt het hele bedrag en alle loopbaanpunten.
// Eén id per ronde; dezelfde ronde nogmaals aanbieden geeft niets (host-kant). Geeft [{ slot, geld, xp, vak, id }].
// slots (S4b): een baan die zelf weet wie er echt bij was (de bus: wie aan boord zat) geeft die mee; dan krijgt alleen wie meedoet
// én in die lijst staat het loon. Zonder slots (null) iedereen die meedoet, zoals altijd.
export function beloningBijbaan(st, verbonden, { basis, vak = null, xp = 0, ronde = null, slots = null } = {}) {
  const geld = Math.min(MAX_REWARD_PER_RONDE, Math.floor(Number(basis) || 0));
  if (!actief(st) || !(geld >= 1)) return [];
  const r = Number.isInteger(ronde) && ronde >= 0 ? ronde : st.ronde;
  const id = gebeurtenisId(st.sessie, 'bb', st.teller * 1000 + r);
  if (!st.boek.claim(id)) return [];
  st.ronde = r + 1;
  const wie = Array.isArray(slots) ? deelnemers(st, verbonden).filter((s) => slots.includes(s)) : deelnemers(st, verbonden);
  return wie.map((slot) => ({ slot, geld, xp: Math.max(0, Math.round(Number(xp) || 0)), vak: typeof vak === 'string' && vak ? vak.slice(0, 20) : null, id }));
}

// ---------------------------------------------------------------- de berichten
// Elk bericht noemt de eigenaar (de plek van wie de baan startte), zodat twee banen naast
// elkaar kunnen lopen (#492). Een oude client negeert het veld en ziet de baan van de host.

export const uitEvent = (st, rol, hulp) => ({ k: 'bijbaan', f: 'uit', id: st.id, label: st.label, rol, hulp, sec: Math.ceil(st.rest), wie: st.wie, owner: st.owner | 0 });
export const startEvent = (st, rol, hulp) => ({ k: 'bijbaan', f: 'start', id: st.id, label: st.label, rol, hulp, owner: st.owner | 0 });
export const afEvent = (owner = 0) => ({ k: 'bijbaan', f: 'af', owner: owner | 0 });
export const laatEvent = (st) => ({ k: 'bijbaan', f: 'laat', label: st.label, owner: st.owner | 0 });
export const eindEvent = (kind, owner = 0) => ({ k: 'bijbaan', f: 'eind', kind: kind === 'fail' || kind === 'quit' || kind === 'dead' || kind === 'wanted' ? kind : 'ok', owner: owner | 0 });
// Het doel van de baan zoals de host het publiceert (world.sideJob, of world.coopSideJobs[slot] voor een gast, #492):
// marker, voortgang, doeltekst en resterende tijd.
export function doelEvent(pub, owner = 0) {
  if (!pub || !pub.active) return null;
  const m = pub.marker && fin(pub.marker.x) && fin(pub.marker.y) ? [Math.round(pub.marker.x * 10) / 10, Math.round(pub.marker.y * 10) / 10] : null;
  // Samen spelen (#983): bij de bezorgronde met verdeelde adressen gaan de andere open adressen als puntjes mee (hoogstens drie)
  const o = (pub.id === 'bezorger' || pub.id === 'nachtbezorger') && Array.isArray(pub.dots) ? pub.dots.slice(0, 3).filter((d) => d && fin(d.x) && fin(d.y)).map((d) => [Math.round(d.x * 10) / 10, Math.round(d.y * 10) / 10]) : [];
  return { k: 'bijbaan', f: 'doel', owner: owner | 0, id: tekst(pub.id, 20), label: tekst(pub.label, 60), m, p: tekst(pub.progress, 80), g: pub.goal ? [tekst(pub.goal.label, 80), tekst(pub.goal.desc || '', 100)] : null, t: fin(pub.timeLeft) ? Math.round(pub.timeLeft) : null, c: tekst(pub.color, 9), h: pub.help ? 1 : 0, ...(o.length ? { o } : null) };
}

// De kortste afstand van een punt tot wie de baan speelt: de host en, bij een baan met een tweede bezorger of helper, de meespelende gasten
// (world.coopHelpers). Zonder samen spelen is dit gewoon de afstand tot de speler.
export function afstandNaast(world, x, y) {
  const p = hoofdspeler(world);
  let best = Math.hypot(x - p.x, y - p.y);
  const hulp = typeof world.coopHelpers === 'function' ? world.coopHelpers() : null;
  if (hulp) for (const h of hulp) best = Math.min(best, Math.hypot(x - h.x, y - h.y));
  return best;
}

// Wat een gast leest: alles wordt gecontroleerd, onbekende soorten geven null.
const eigenaar = (b) => (Number.isInteger(b.owner) && b.owner >= 1 && b.owner <= 32 ? b.owner : 0);
export function leesBijbaan(b) {
  if (!b || b.k !== 'bijbaan' || typeof b.f !== 'string') return null;
  if (b.f === 'uit') return typeof b.id === 'string' && typeof b.label === 'string' ? { f: 'uit', owner: eigenaar(b), id: tekst(b.id, 20), label: tekst(b.label, 60), rol: tekst(b.rol, 30), hulp: tekst(b.hulp, 160), wie: tekst(b.wie, 24), sec: fin(b.sec) ? Math.max(1, Math.min(30, b.sec)) : UITNODIGING_S } : null;
  if (b.f === 'start') return typeof b.id === 'string' ? { f: 'start', owner: eigenaar(b), id: tekst(b.id, 20), label: tekst(b.label, 60), rol: tekst(b.rol, 30), hulp: tekst(b.hulp, 160) } : null;
  if (b.f === 'af') return { f: 'af', owner: eigenaar(b) };
  if (b.f === 'laat') return { f: 'laat', owner: eigenaar(b), label: tekst(b.label, 60) };
  if (b.f === 'eind') return { f: 'eind', owner: eigenaar(b), kind: ['ok', 'fail', 'quit', 'dead', 'wanted'].includes(b.kind) ? b.kind : 'ok' };
  if (b.f === 'doel') {
    const m = Array.isArray(b.m) && b.m.length === 2 && fin(b.m[0]) && fin(b.m[1]) ? { x: b.m[0], y: b.m[1] } : null;
    const g = Array.isArray(b.g) && typeof b.g[0] === 'string' ? { label: tekst(b.g[0], 80), desc: tekst(b.g[1], 100) } : null;
    return { f: 'doel', owner: eigenaar(b), id: tekst(b.id, 20), label: tekst(b.label, 60), marker: m, progress: tekst(b.p, 80), goal: g, timeLeft: fin(b.t) ? Math.max(0, b.t) : null, color: /^#[0-9a-f]{3,8}$/i.test(b.c) ? b.c : '#ff9a3c', help: b.h === 1, dots: Array.isArray(b.o) ? b.o.slice(0, 3).filter((a) => Array.isArray(a) && a.length === 2 && fin(a[0]) && fin(a[1])).map((a) => ({ x: a[0], y: a[1] })) : [] };
  }
  return null;
}
// De halte-optie van een gast die een busdienst vanaf een halte vraagt: alleen de sleutels (lijn-id, richting, nummer); de host zoekt zelf de
// echte optie bij de plek van die gast (sidejobs.js startOpVerzoek), een verzonnen lijn doet niets.
export function leesHalte(h) {
  if (!h || typeof h !== 'object' || typeof h.lijn !== 'string') return null;
  const dir = h.dir === -1 ? -1 : 1;
  return { lijn: tekst(h.lijn, 80), dir, index: Number.isInteger(h.index) ? h.index : -1 };
}

// Wat de host van een gast leest. owner: de baan waar het antwoord, de hulpactie of de stop bij hoort (#492).
export function leesGast(b) {
  if (!b || b.k !== 'bijbaangast' || !['ja', 'nee', 'start', 'actie', 'stop'].includes(b.a)) return null;
  if (b.a === 'start') return typeof b.id === 'string' && gastMagStarten(b.id) ? { a: 'start', id: b.id, halte: leesHalte(b.halte) } : null;
  return { a: b.a, owner: eigenaar(b) };
}

// ---------------------------------------------------------------- de host: koppeling met het net

// Haken die coopnet.js zet (het betalen gaat via payGuest en de melding via world.coopMeld).
const haken = { betaalGast: null };
export function zetBijbaanHaken(h) { Object.assign(haken, h || {}); }

const rosterVan = (world) => { const n = world.coopNet; return n && n.hub && n.hub.roster ? n.hub.roster.spelers : []; };
const naamVan = (world, slot) => spelerNaam(rosterVan(world).find((s) => s.slot === slot));
const verbondenSet = (world) => new Set(verbondenGasten(world).map((s) => s.slot));
const meldGast = (world, slot, t) => { if (world.coopMeld) world.coopMeld(slot, t); };
const meldHost = (world, t) => { if (world.addMessage) world.addMessage(t, 4); };

// De host heeft een baan gestart (sidejobs.js startJob). Alleen banen uit de tabel worden gedeeld; een andere baan blijft zoals hij was.
// Geeft true als de baan gedeeld wordt. starter = de plek van de gast die erom vroeg (of null); owner = de speler van wie de baan is (#492).
export function bijbaanStart(world, id, label, starter = null, owner = null) {
  const n = world.coopNet;
  if (!n || n.role !== 'host' || !n.hub || !bijbaanMetCoop(id)) return false;
  const plek = Number.isInteger(owner) ? owner : starter != null ? starter : 0;
  if (actief(staatVan(n, plek))) return false; // deze speler heeft al een baan
  // De host wordt alleen gevraagd als hij zelf geen baan heeft en nergens anders aan meedoet (#492); anders telt hij meteen als nee.
  const hostVrij = !bezetInBaan(n, 0);
  const st = bijbaanStaat(n, plek), regel = BIJBAAN_REGELS[id];
  // Nodig alleen spelers uit die nog geen eigen baan hebben en nergens anders aan meedoen (#492).
  // De starter zat in de lijst en krijgt in beginBijbaan meteen 'ja' (hij hoeft niet te antwoorden).
  const gasten = verbondenGasten(world).map((s) => s.slot).filter((s) => !bezetInBaan(n, s));
  const wie = starter != null ? naamVan(world, starter) : naamVan(world, 0);
  const uit = beginBijbaan(st, id, label, gasten, starter, wie, hostVrij);
  if (starter != null) { meldHost(world, BIJBAAN_TEKST.hostStart(wie, label)); n.hub.announce(startEvent(st, regel.rol, regel.hulp), starter); }
  for (const u of uit) n.hub.announce(uitEvent(st, regel.rol, regel.hulp), u.slot);
  if (uit.length) meldHost(world, `Uitnodiging voor ${label} verstuurd.`);
  return true;
}

// Wie mag het loon van deze ronde hebben, naast J zeggen (null: iedereen die meedoet)? Een baan met betaaltZelf geeft het zelf mee (de bus).
// Een passagiersrol (taxi, nachttaxi, rondvaart, veer) betaalt alleen wie aan het eind van de rit echt in het voertuig van de eigenaar zit
// (S13, kwaliteitsronde 0.70): J zeggen en dan op de stoep blijven staan levert niets op.
export function loonSlots(world, id, owner = 0, slots = null) {
  const regel = BIJBAAN_REGELS[id];
  if (!regel) return null;
  if (regel.betaaltZelf) return Array.isArray(slots) ? slots : null;
  if (regel.rol !== 'passagier') return null;
  const eig = owner > 0 ? lichaamVan(world, owner) : hoofdspeler(world);
  const v = eig ? (owner > 0 ? eig.inVeh : eig.inVehicle) : null;
  const uit = owner > 0 ? [owner] : []; // wie de baan reed, krijgt altijd zijn eigen loon
  if (!v) return uit;
  for (const f of Object.values(world.coopFigures || {})) if (f && f.slot >= 1 && f.slot !== owner && f.inVeh === v) uit.push(f.slot);
  const hp = owner > 0 ? hoofdspeler(world) : null; // de host rijdt mee in de taxi van een gast (#492)
  if (hp && hp.inVehicle === v) uit.push(0);
  return uit.sort((a, b) => a - b);
}

// Een ronde is afgerond (sidejobs.js completeRound): elke meespeler krijgt het volle bedrag, per eigenaar (#492).
// Geeft true als de baan gedeeld wordt (ook zonder meespelers: dan blijft het oude delen buiten beeld, want de
// eigenaar kreeg alles al), anders false.
export function bijbaanBeloning(world, id, basis, vak = null, xp = 0, ronde = null, owner = 0, slots = null, stand = null) {
  const n = world.coopNet;
  if (!n || n.role !== 'host' || !n.hub || !bijbaanMetCoop(id)) return false;
  const st = staatVan(n, owner);
  if (!actief(st) || st.id !== id) return false;
  const betaald = beloningBijbaan(st, verbondenSet(world), { basis, vak, xp, ronde, slots: loonSlots(world, id, owner, slots) });
  const hostMee = hostMeeBijbaan(st); // wie N zei staat niet op de beloningskaart (#1609, audit K1)
  for (const b of betaald) if (haken.betaalGast) haken.betaalGast(world, b.slot, b.geld, b.vak ? { vak: b.vak, xp: b.xp, job: id, ...(stand ? { reeks: stand.reeks, dienst: stand.dienst } : {}) } : null, b.id);
  if (betaald.length && hostMee && world.coopToonBeloning) { try { world.coopToonBeloning({ titel: st.label, basis, aantal: betaald.length + (hostMee ? 1 : 0), punten: xp, slots: [...(hostMee ? [0] : []), ...betaald.map((x) => x.slot)] }); } catch (e) { /* alleen een weergave */ } } // de kaart van wie het spel draait
  // de tweede kans: wie niet antwoordde of later aansloot, krijgt nu de vraag voor de volgende ronde (geen loon voor de ronde die hij miste)
  const regel = BIJBAAN_REGELS[id];
  for (const s of tweedeKansBijbaan(st, verbondenSet(world))) {
    if (s > 0) n.hub.announce(uitEvent(st, regel.rol, regel.hulp), s);
    else meldHost(world, `Doe je mee met de volgende ronde van ${st.label}? {J} = ja, {N} = nee.`);
  }
  if (betaald.length && n.hub) { // en elke gast zijn eigen kaart (bericht 'beloningkaart'; een oude client negeert het): zijn eigen bedrag en de namen van wie meedeed
    const namen = [...(hostMee ? [0] : []), ...betaald.map((x) => x.slot)].map((s) => { const r = (world.coopSpelers || []).find((x) => x.slot === s); return { slot: s, naam: r ? r.naam : '', kleur: r ? r.kleur : undefined, vorm: r ? r.vorm : undefined }; });
    for (const b of betaald) { try { n.hub.announce({ k: 'beloningkaart', titel: st.label, namen, basis: b.geld, punten: b.xp }, b.slot); } catch (e) { /* weg */ } }
  }
  return true;
}

// De baan is voorbij (afgerond, mislukt of gestopt): iedereen die meekijkt hoort het en de toestand wordt opgeruimd.
// Een baan van de host gaat naar alle gasten (wie meekeek, ziet dat het klaar is); de eigen baan van een gast (#492)
// gaat naar hem en naar wie meedoet, zodat het einde van de een het doel van de ander niet wist (een gast met een eigen baan negeert het: overEigenBaan).
export function bijbaanEind(world, kind = 'ok', owner = 0) {
  const n = world.coopNet;
  if (!n || n.role !== 'host' || !n.hub) return false;
  const st = staatVan(n, owner);
  if (!actief(st)) return false;
  const e = eindEvent(kind, st.owner | 0);
  if (!owner) for (const s of verbondenGasten(world)) n.hub.announce(e, s.slot);
  else {
    n.hub.announce(e, owner);
    // wie meedeed (J) of nog moest antwoorden hoort het einde ook (#1011): anders blijft hij 'meedoen' en kan hij geen eigen baan starten
    const verb = verbondenSet(world);
    for (const k of Object.keys(st.keuze || {}).map(Number)) if (k > 0 && k !== owner && verb.has(k) && (st.keuze[k] === 'ja' || st.keuze[k] === 'wacht')) n.hub.announce(e, k);
  }
  eindeBijbaan(st);
  return true;
}

// Een gast sluit aan terwijl een baan loopt: geen late instap, een melding, hij kijkt mee.
export function bijbaanLaat(world, slot, owner = 0) {
  const n = world.coopNet, st = staatVan(n, owner);
  if (!n || n.role !== 'host' || !actief(st) || !laatBijbaan(st, slot)) return false;
  n.hub.announce(laatEvent(st), slot);
  return true;
}
// Een gast viel weg of ging weg: zijn eigen baan stopt (zijn dienst kan niet zonder hem), en bij de baan
// van een ander telt hij niet meer mee. De baan van een andere speler blijft gewoon lopen (#492).
export function bijbaanWeg(world, slot) {
  const n = world.coopNet;
  if (!n || n.role !== 'host') return false;
  let gedaan = false;
  const eigen = staatVan(n, slot);
  if (actief(eigen)) {
    if (world.sideJobActions && world.sideJobActions.stopVoor) world.sideJobActions.stopVoor(slot);
    else bijbaanEind(world, 'quit', slot);
    gedaan = true;
  }
  for (const st of Object.values(n.bijbanen || {})) if (st !== eigen && verlaatBijbaan(st, slot)) gedaan = true;
  return gedaan;
}

// Waar de meespelers staan (host): voor het ophalen en afgeven te voet. Alleen banen met positie: true, en alleen wie meespeelt.
export function bijbaanHelpers(world, owner = 0) {
  const n = world.coopNet, st = staatVan(n, owner);
  if (!n || n.role !== 'host' || !actief(st) || !BIJBAAN_REGELS[st.id] || !BIJBAAN_REGELS[st.id].positie) return [];
  const uit = [];
  // the job of a guest (owner >= 1): the host who said J helps too (plek 0 is no connected guest and has no guest body)
  const verbonden = verbondenSet(world);
  if (owner) verbonden.add(0);
  for (const slot of deelnemers(st, verbonden)) {
    const l = slot === 0 ? hoofdspeler(world) : lichaamVan(world, slot); if (!l) continue;
    const p = l.inVehicle && fin(l.inVehicle.x) && fin(l.inVehicle.y) ? l.inVehicle : l;
    if (fin(p.x) && fin(p.y)) uit.push({ slot, x: p.x, y: p.y });
  }
  return uit;
}

// G17 (#1460): wie stemt mee bij een meerkeuzebaan? De verbonden gasten die J zeiden, zonder de eigenaar van de baan zelf (die stemt
// met zijn eigen toetsen). Alleen bij de host; leeg zonder lopende baan.
export function bijbaanStemmers(world, owner = 0) {
  const n = world.coopNet, st = staatVan(n, owner);
  if (!n || n.role !== 'host' || !actief(st)) return [];
  return deelnemers(st, verbondenSet(world)).filter((s) => s >= 1 && s !== (owner | 0));
}

// De host antwoordt op Meedoen? bij een baan die een gast startte (J of N). Geeft true als het antwoord telde.
export function bijbaanHostAntwoord(world, ja, owner = 0) {
  const n = world.coopNet, st = n && n.role === 'host' && staatVan(n, owner);
  if (!st || !antwoordBijbaan(st, 0, ja)) return false;
  if (!ja) meldHost(world, BIJBAAN_TEKST.hostNee);
  return true;
}
// Zei deze speler J op de gedeelde baan van owner (S13, kwaliteitsronde 0.70)? Alleen wie echt meedoet krijgt loon: een gast die N zei
// en toch in de bus stapt, rijdt mee als reiziger. Zonder gedeelde baan (solo, of een baan die niemand vroeg) telt iedereen zoals altijd.
export function zeiJaBijbaan(world, slot, owner = 0) {
  const n = world && world.coopNet, st = n && staatVan(n, owner);
  if (!actief(st)) return true;
  return slot === (st.owner | 0) || st.keuze[slot] === 'ja';
}
// Doet de eigenaar mee met de lopende baan? (sidejobs.js: zonder dit krijgt de host geen loon)
export function bijbaanHostMee(world, owner = 0) {
  const n = world.coopNet, st = n && staatVan(n, owner);
  return !n || n.role !== 'host' || !st || hostMeeBijbaan(st);
}

// Met hoeveel spelers loopt de baan? Voor de groepsbonus (1+1=3, #492): de host telt mee
// als hij ja zei, anders alleen de gasten die meedoen.
export function bijbaanAantal(world, owner = 0) {
  const n = world && world.coopNet, st = n && staatVan(n, owner);
  if (!n || n.role !== 'host' || !actief(st)) return 1;
  return Math.max(1, deelnemers(st, verbondenSet(world)).length);
}

// De gepubliceerde stand van een baan: de host in world.sideJob, een gast in world.coopSideJobs (sidejobs.js, #492).
const standVan = (world, owner = 0) => (owner ? (world.coopSideJobs || {})[owner] || null : world.sideJob);

// Wie ziet het doel van deze baan? De baan van de host: alle gasten (wie meekeek, ziet waar het is, zoals altijd).
// De eigen baan van een gast: alleen de eigenaar, zodat twee banen elkaars doel niet overschrijven (#492).
function doelPubliek(world, st) {
  const n = world.coopNet;
  if (!st.owner) return verbondenGasten(world).map((s) => s.slot);
  return st.owner > 0 ? [st.owner] : [];
}

// Elke frame bij de host (coopnet.js tickCoopNet): de uitnodiging telt af, wie niet antwoordt kijkt mee, het doel gaat naar de anderen.
// Alle banen naast elkaar (#492): elke speler zijn eigen uitnodiging, doel en klok.
// F3b (testbank samenbaan1): de host start de taxi, zijn uitlegkaart pauzeert iedereen ~10 s, de J van de gast valt in die pauze weg
// (toets leest niet tijdens paused/uiPaused) en de uitnodiging liep intussen af: de gast keek mee in plaats van mee te doen.
export const stilGezet = (world) => !!(world && (world.paused || world.uiPaused));
export function bijbaanHostTik(world, dt) {
  const n = world.coopNet; if (!n || n.role !== 'host' || !n.bijbanen) return false;
  // Eén toets, één baan: de host kan voor meerdere gastenbanen wachten, maar een J of N geldt voor de eerste
  // die nog een antwoord nodig heeft (#492). Zo beantwoordt één druk niet meteen alle wachtende banen.
  const inp = world.input;
  const toets = (k) => !!(inp && inp.wasPressed && !world.paused && !world.uiPaused && inp.wasPressed(k));
  let antwoord = null;
  if (toets('j')) antwoord = true; else if (toets('n')) antwoord = false;
  let any = false;
  for (const st of Object.values(n.bijbanen)) {
    if (!actief(st)) continue;
    any = true;
    if (antwoord != null && st.keuze[0] === 'wacht') { bijbaanHostAntwoord(world, antwoord, st.owner); antwoord = null; }
    for (const s of tikBijbaan(st, stilGezet(world) ? 0 : dt, verbondenSet(world))) n.hub.announce(afEvent(st.owner), s); // geen antwoord is nee; tijdens een gedeelde pauze (de uitlegkaart van de baan) telt de uitnodiging niet af
    st.tDoel += dt;
    if (st.tDoel >= DOEL_S) {
      st.tDoel = 0;
      const e = doelEvent(standVan(world, st.owner), st.owner);
      if (e) {
        const sig = JSON.stringify({ ...e, t: e.t == null ? null : Math.floor(e.t / 2) }); // een tikkende klok stuurt niet elke halve seconde
        if (sig !== st.laatsteDoel) { st.laatsteDoel = sig; for (const s of doelPubliek(world, st)) n.hub.announce(e, s); }
      }
    }
  }
  return any;
}

// Een nieuwe gast ziet meteen waar de baan van de host staat.
export function bijbaanVoorNieuwe(world, slot) {
  const n = world.coopNet, st = n && staatVan(n, 0); if (!n || n.role !== 'host' || !actief(st)) return false;
  const e = doelEvent(world.sideJob); if (e) n.hub.announce(e, slot);
  return bijbaanLaat(world, slot, 0);
}

// Een bericht van een gast bij de host.
export function bijbaanHandleGast(world, body, van) {
  const n = world.coopNet, b = leesGast(body);
  if (!n || n.role !== 'host' || !b || !(van >= 1)) return false;
  const acties = world.sideJobActions;
  if (b.a === 'ja' || b.a === 'nee') {
    const st = staatVan(n, b.owner);
    if (!actief(st)) return false;
    const regel = BIJBAAN_REGELS[st.id];
    if (b.a === 'ja' && bezetInBaan(n, van)) { antwoordBijbaan(st, van, false); meldGast(world, van, BIJBAAN_TEKST.bezig); return false; } // één baan per speler (#492)
    const ok = antwoordBijbaan(st, van, b.a === 'ja');
    if (ok && regel) n.hub.announce(b.a === 'ja' ? startEvent(st, regel.rol, regel.hulp) : afEvent(st.owner), van);
    return ok;
  }
  if (b.a === 'start') { // een gast vraagt zijn eigen baan te starten (#492)
    if (!acties || !acties.startVoor) return false;
    if (bezetInBaan(n, van)) { meldGast(world, van, BIJBAAN_TEKST.bezig); return false; }
    const W = n.wed; if (W && (W.r || W.sc || W.lv || W.u)) { meldGast(world, van, BIJBAAN_TEKST.wedstrijd); return false; } // een wedstrijd loopt (of wordt gevraagd)
    const r = acties.startVoor(b.id, van, b.halte || null);
    if (!r || !r.ok) { meldGast(world, van, (r && r.reden) || BIJBAAN_TEKST.nietGedeeld); return false; }
    return true;
  }
  if (b.a === 'stop') { // een gast stopt zijn eigen dienst (#492); de baan van een ander kan hij niet stoppen
    const st = staatVan(n, b.owner);
    if (!actief(st) || (st.owner | 0) !== van) return false;
    if (!acties || !acties.stopVoor) return false;
    return !!acties.stopVoor(van);
  }
  if (b.a === 'actie') { // een hulpactie (een krant gooien, bij de vracht laden of lossen) vanaf de plek van de gast zelf
    const st = staatVan(n, b.owner) || staatVan(n, 0); // de baan waar hij in meedoet (#492)
    const regel = st && BIJBAAN_REGELS[st.id];
    if (!actief(st) || !regel || !regel.actie || !acties || !acties.helperActie) return false;
    if (!deelnemers(st, verbondenSet(world)).includes(van)) return false;
    const nu = Number.isFinite(world.time) ? world.time : Date.now() / 1000;
    if (nu - (st.laatsteActie[van] || -99) < ACTIE_WACHT_S) return false;
    st.laatsteActie[van] = nu;
    const l = lichaamVan(world, van); if (!l) return false;
    const p = l.inVehicle && fin(l.inVehicle.x) ? l.inVehicle : l;
    return !!acties.helperActie(van, p.x, p.y, st.owner | 0, snelheidVan(l)); // the speed too: a throw from a moving bike is less precise
  }
  return false;
}

// How fast a guest moves (m/s): his vehicle (a guest body sits in inVeh, #502) or his own walking speed.
export function snelheidVan(l) {
  if (!l) return 0;
  const v = l.inVeh || l.inVehicle;
  if (v) return fin(v.speed) ? Math.abs(v.speed) : 0;
  return Math.hypot(fin(l.vx) ? l.vx : 0, fin(l.vy) ? l.vy : 0);
}

// ---------------------------------------------------------------- de gast: berichten van de host en het scherm

export const gastStaat = (world) => world.coopBijbaanGast || (world.coopBijbaanGast = { uitn: null, deelt: false, id: null, label: '', rol: '', hulp: '', laat: null, actieT: -99, owner: 0 });

// Gaat dit bericht over de baan die deze gast volgt? Een gast met een eigen baan (#492) laat de berichten
// van de baan van de host of van een andere gast niet zijn eigen doel wissen.
const overEigenBaan = (G, b) => !(G.id || G.uitn) || (G.owner | 0) === (b.owner | 0);
export function bijbaanHandleHost(world, body) {
  const n = world.coopNet, b = leesBijbaan(body);
  if (!n || n.role !== 'client' || !b) return false;
  const G = gastStaat(world);
  if (!overEigenBaan(G, b)) return false;
  switch (b.f) {
    case 'uit': G.uitn = { id: b.id, label: b.label, rol: b.rol, hulp: b.hulp, wie: b.wie, rest: b.sec, owner: b.owner }; G.owner = b.owner; G.deelt = false; G.id = b.id; G.label = b.label; G.laat = null; return true;
    case 'start': G.uitn = null; G.deelt = true; G.id = b.id; G.label = b.label; G.rol = b.rol; G.hulp = b.hulp; G.owner = b.owner; G.laat = null; if (world.addMessage) world.addMessage(BIJBAAN_TEKST.ja(b.label, b.hulp), 5); return true;
    case 'af': G.uitn = null; G.deelt = false; if (world.addMessage) world.addMessage(BIJBAAN_TEKST.nee, 4); return true;
    case 'laat': G.uitn = null; G.deelt = false; G.laat = b.label; if (world.addMessage) world.addMessage(BIJBAAN_TEKST.laat(b.label), 5); return true;
    case 'doel': {
      const sj = world.sideJob || (world.sideJob = {});
      Object.assign(sj, { active: true, id: b.id, label: b.label, color: b.color, marker: b.marker, dots: b.dots || [], progress: b.progress, timeLeft: b.timeLeft, goal: b.goal, bus: null, help: !!b.help });
      G.id = b.id; G.owner = b.owner; if (!G.label) G.label = b.label;
      return true;
    }
    case 'eind': {
      wisDoel(world);
      if (world.addMessage && (G.deelt || G.uitn)) world.addMessage(b.kind === 'ok' ? BIJBAAN_TEKST.eindOk : BIJBAAN_TEKST.eindStop, 4);
      G.uitn = null; G.deelt = false; G.id = null; G.label = ''; G.laat = null; G.owner = 0;
      return true;
    }
    default: return false;
  }
}
function wisDoel(world) {
  const sj = world.sideJob;
  if (sj && sj.active) Object.assign(sj, { active: false, id: null, label: '', marker: null, dots: [], progress: '', timeLeft: null, goal: null, bus: null, help: false });
}
// Het scherm van de gast ruimt op (de verbinding is weg of de host stopte).
export function bijbaanGastReset(world) {
  const G = world.coopBijbaanGast; if (!G) return;
  if (G.id || G.deelt || G.uitn) wisDoel(world);
  G.uitn = null; G.deelt = false; G.id = null; G.label = ''; G.laat = null; G.owner = 0;
}

// De gast antwoordt op de uitnodiging.
export function bijbaanGastStuur(world, a) {
  const n = world.coopNet, G = gastStaat(world);
  if (!n || n.role !== 'client' || !n.session || !leesGast({ k: 'bijbaangast', a, id: 'taxi' })) return false;
  if ((a === 'ja' || a === 'nee') && !G.uitn) return false;
  const owner = G.uitn ? (G.uitn.owner | 0) : (G.owner | 0); // bij welke baan hoort dit antwoord (#492)
  if (a === 'ja' || a === 'nee') G.uitn = null;
  return n.session.sendEvent({ k: 'bijbaangast', a, owner });
}
// Een gast kiest bij een halte een busdienst (bushalte.js): hetzelfde startverzoek als bij het bord, met de lijn en de richting. De host zoekt de optie
// zelf bij de plek van de gast. Geeft een tekst voor het menu (of false als er geen sessie is).
export function bijbaanGastStartHalte(world, optie) {
  const n = world.coopNet;
  if (!n || n.role !== 'client' || !n.session || !optie || !optie.line) return false;
  if (!gastMagStarten('lijn')) return false;
  const G = gastStaat(world);
  if (G && G.deelt) { if (world.addMessage) world.addMessage(BIJBAAN_TEKST.bezig, 3); return false; }
  n.session.sendEvent({ k: 'bijbaangast', a: 'start', id: 'lijn', halte: { lijn: String(optie.line.id), dir: optie.dir, index: optie.index } });
  return BIJBAAN_TEKST.gevraagd('de busdienst');
}

// De gast stopt zijn eigen dienst (pausemenu → Stoppen, #492). Alleen zijn eigen baan: die van de host of van een
// andere gast laat hij met rust. De host voert de stop uit en stuurt het einde terug.
export function bijbaanGastStop(world) {
  const n = world.coopNet, G = world.coopBijbaanGast;
  if (!n || n.role !== 'client' || !n.session || !G || !G.deelt || !G.id) return false;
  const eigen = n.session.slot | 0;
  if ((G.owner | 0) !== eigen) return false; // hij doet mee met een baan van een ander: die stopt hij niet
  return n.session.sendEvent({ k: 'bijbaangast', a: 'stop', owner: eigen });
}
// E bij een gast: een baan starten (bij een startpunt) of een hulpactie doen (tijdens een baan met actie). Geeft true als E hiervoor was.
// Een actie-rol zonder positie (vracht) helpt vanuit het voertuig van de host: zit de gast daar nog niet in, dan is E om in te stappen
// (coopgastlokaal.js gastGebruik) en niet voor de baan, zodat een bijrijder altijd eerst kan instappen. Een helper te voet (krantenwijk,
// positie true) doet zijn actie gewoon vanaf zijn eigen plek.
const actieVanuitVoertuig = (regel) => !!regel && regel.actie && !regel.positie;
export function bijbaanGastE(world) {
  const n = world.coopNet, G = world.coopBijbaanGast;
  if (!n || n.role !== 'client' || !n.joined || !n.session || world.paused) return false;
  const regel = G && G.id ? BIJBAAN_REGELS[G.id] : null;
  const acties = world.sideJobActions;
  // Een actie-rol vanuit het voertuig (vracht) claimt E alleen als de host-publicatie zegt dat er
  // nu iets te helpen is; anders blijft E gewoon uitstappen, ook tijdens het koppelen en de rit (#492).
  const hulpNu = !!(world.sideJob && world.sideJob.help);
  // alleenBijHulp (de tweede sjouwer): E te voet alleen als er nu iets te sjouwen is; in het busje stapt E gewoon uit
  const nuTeVoet = regel && regel.alleenBijHulp ? hulpNu && !world.coopInVoertuig : true;
  if (G && G.deelt && regel && regel.actie && nuTeVoet && (!actieVanuitVoertuig(regel) || (world.coopInVoertuig && hulpNu))) {
    const nu = Number.isFinite(world.time) ? world.time : Date.now() / 1000;
    if (nu - G.actieT < ACTIE_WACHT_S) return true;
    G.actieT = nu;
    n.session.sendEvent({ k: 'bijbaangast', a: 'actie', owner: G.owner | 0 });
    return true;
  }
  const p = hoofdspeler(world);
  if (!p || world.coopInVoertuig || !acties || !acties.spotBij) return false;
  const spot = acties.spotBij(p.x, p.y);
  if (!spot) return false;
  if (!bijbaanMetCoop(spot.id)) {
    // #819: een gast hoort waarom niet én wat hij intussen zelf kan doen.
    if (world.addMessage) world.addMessage(BIJBAAN_TEKST.alleenEigenSpel, 4);
    // Lui geladen: zo blijft coopbijbaan Node-safe (geen HUD/three in de pure tests).
    import('./samenplan.js').then((m) => m.toonEigenPlan(world)).catch(() => {});
    return true;
  }
  // F3z (testbank ovgast): de opener draait deze baan al (de uitnodiging of het meedoen gaat erover): E bij het bord is dan geen startverzoek
  // maar instappen. De gast naast het bord en de bus kreeg drie keer 'start wie het spel opende' en kwam de bus niet in.
  if (G && G.id === spot.id && (G.uitn || G.deelt) && !gastMagStarten(spot.id)) return false;
  if (!gastMagStarten(spot.id)) { // S4b: boerderij (de bus en lijn 3 mag elke speler zelf starten)
    if (spot.id === 'boerderij') boerderijErfMelding(world, !!(G && (G.id || G.uitn))); // B13 (#1476): een gast heeft een eigen route naar zijn akker
    else if (world.addMessage) world.addMessage(BIJBAAN_TEKST.alleenOpener(spot.name), 4);
    return true;
  }
  // Wie al meespeelt in een baan kan er geen tweede bij doen. Wie alleen een uitnodiging heeft of meekijkt (#492)
  // mag wel zijn eigen baan beginnen: hij laat die uitnodiging dan schieten.
  if (G && G.deelt) { if (world.addMessage) world.addMessage(BIJBAAN_TEKST.bezig, 3); return true; }
  if (G && (G.id || G.uitn)) { G.uitn = null; G.id = null; G.label = ''; G.laat = null; G.owner = 0; }
  if (world.addMessage) world.addMessage(BIJBAAN_TEKST.gevraagd(spot.name), 3);
  n.session.sendEvent({ k: 'bijbaangast', a: 'start', id: spot.id });
  return true;
}

// B13 (#1476): bij het erf zegt een gast waar hij wel kan werken (zijn eigen akker). Lui geladen: coopbijbaan blijft zo Node-safe.
function boerderijErfMelding(world, otherRuns) {
  import('./boerderijlive.js').then((m) => {
    const tekst = yardText(yardPath({ role: 'guest', hasPlot: m.heeftEigenAkker(), otherRuns, hasSharedField: !!(world.farmSamen && Object.keys(world.farmSamen.velden).length) }));
    if (tekst && world.addMessage) world.addMessage(tekst, 6);
  }).catch(() => { if (world.addMessage) world.addMessage(BIJBAAN_TEKST.alleenOpener('Het loonwerk'), 4); });
}

// Het kaartje: de uitnodiging bij een gast, wie al antwoordde bij de host. Zelfde vorm als coopwedstrijd3d.js kaartModel.
// De host kan voor meerdere banen tegelijk kiezen (#492); hij ziet eerst de baan waar hij zelf nog moet antwoorden.
export function bijbaanKaartModel(world) {
  const n = world.coopNet; if (!n) return null;
  if (n.role === 'host') {
    const staten = Object.values(n.bijbanen || {}).filter((st) => actief(st) && !st.gesloten && Object.values(st.keuze).includes('wacht'));
    const st = staten.find((q) => q.keuze[0] === 'wacht') || staten[0];
    if (!st) return null;
    if (st.keuze[0] === 'wacht') return { soort: 'uitnodiging', titel: 'Meedoen?', regels: [`${st.wie || 'Een speler'} begon ${st.label}.`], voet: `{J} = ja, {N} = nee (zonder antwoord doe je niet mee en krijg je geen loon). Nog ${Math.ceil(st.rest)} seconden.` };
    const regels = Object.keys(st.keuze).map(Number).map((s) => `${naamVan(world, s)}: ${st.keuze[s] === 'ja' ? 'doet mee' : st.keuze[s] === 'nee' ? 'doet niet mee' : 'kiest nog'}`);
    return { soort: 'uitnodiging', titel: `${st.label}: uitnodiging verstuurd`, regels, voet: `Nog ${Math.ceil(st.rest)} seconden.` };
  }
  const G = world.coopBijbaanGast; if (!G || !G.uitn) return null;
  const u = G.uitn;
  return { soort: 'uitnodiging', titel: 'Meedoen?', regels: [`${u.wie || 'De ander'} begint ${u.label}. Jij bent ${u.rol}. ${u.hulp}`, '{J} = ja, {N} = nee (zonder antwoord kijk je mee).'], voet: `Nog ${Math.ceil(u.rest)} seconden. Wie meedoet krijgt bij elke ronde de volledige beloning.` };
}

// Elke frame bij elke speler (coopnet.js tickCoopNet): bij een gast J en N en het aftellen van de uitnodiging, de resterende tijd van de baan tikt mee.
export function bijbaanGastTik(world, dt) {
  const n = world.coopNet, G = world.coopBijbaanGast; if (!n || n.role !== 'client' || !G) return false;
  const inp = world.input;
  const toets = (k) => !!(inp && inp.wasPressed && !world.paused && !world.uiPaused && inp.wasPressed(k));
  if (G.uitn) {
    if (!stilGezet(world)) G.uitn.rest -= dt; // tijdens de pauze (de uitlegkaart van de host) leest J niet: dan telt de klok ook niet
    if (G.uitn.rest <= 0) G.uitn = null; // zonder antwoord kijk je mee; de host rekent dat zelf ook zo
    else if (toets('j')) bijbaanGastStuur(world, 'ja');
    else if (toets('n')) bijbaanGastStuur(world, 'nee');
  }
  const sj = world.sideJob;
  if (G.id && sj && sj.active && Number.isFinite(sj.timeLeft)) sj.timeLeft = Math.max(0, sj.timeLeft - klokDt(dt, klokFactorVan(world, 0)));
  return true;
}

// Samen spelen (#291): wat een gast mag doen, met een duidelijke regel per actie. Pure regels en
// teksten (geen three.js, geen DOM), zodat het testbaar is en docs/COOP-GAST.md er precies hetzelfde in zegt.
//
// Het uitgangspunt: de wereld, het verhaal, de missies en de voertuigen zijn van wie het spel opende (de host);
// een gast speelt mee. Wat een gast zelf doet, doet hij op zijn eigen scherm met zijn eigen geld en spullen
// (winkels, automaten), of het gebeurt bij de host op zijn lichaam (instappen als bijrijder, het stuur krijgen).
// Alles wat de wereld van de host zou veranderen buiten zijn lichaam (een voertuig kopen, een gesprek met een
// voorbijganger, een bijbaan of minigame starten) kan niet; de gast hoort dat in een korte melding.

import { DRIVE_HORN } from './multiplayerdrivebuttons.js';

// winkels waar een gast zelf iets koopt: alleen spullen voor hemzelf (geen voertuigen of wapens)
// #1560: ook wapens en voertuigen (auto, fietsen, boot, heli): je koopt voor je eigen bezit met je eigen geld; een voertuig laat de host als kopie bij je neerzetten (coopbezit.js)
export const WINKELS_GAST = new Set(['kleding', 'kapper', 'tabak', 'super', 'snack', 'eikea', 'wapens', 'auto', 'fietsen', 'boot', 'heli', 'tuning', 'fietsenmaker', 'pand', 'jacht', 'garagebox']); // #1560/#1701 (voorstel ja, per speler met eigen geld): pand, jachtwinkel en garagebox ook; de lak gaat via overspuiten (multiplayerwanted.js), geen winkel. besluit eigenaar 13-12: ook voertuigen, in je eigen collectie (geen hostrecht)
export const winkelMagVoorGast = (type) => WINKELS_GAST.has(type);

export const ALLEEN_EIGEN_SPEL = 'Dat kan alleen in je eigen spel.';
// Activiteiten die een gast zelf speelt, op zijn eigen scherm, met zijn eigen voortgang en geld (#429, #434): ze veranderen de wereld van wie
// het spel opende niet (geen voertuig, geen personage, geen verplaatsing van zijn lichaam). Hengelen is alleen de minigame en de vangst in
// het eigen visboek; pannenkoeken bakken en de beiaard zijn losse spelletjes bij een vaste plek. Carbid schieten (G4, 10-12) ook: het erf bouwt een gast al
// zelf (gastTick), de knal, de deksel en de doelen zijn van zijn eigen scherm en de prijs gaat naar zijn eigen geld; de klok springt in een sessie niet naar
// de schemer (carbid.js). Wat zijn lichaam verplaatst of een wedstrijd is (discgolf, pitch en put, skatepark, kartbaan, zwemmen, klimmen, vliegles,
// botsautootjes, padel enzovoort) is een gedeelde wedstrijd of blijft bij wie het spel opende.
// Zwemmen in het zwembad en een ritje in het reuzenrad Hoogvlieger (G11, 11-12) ook: ze zetten het lichaam van de gast alleen op ZIJN eigen scherm in het
// water of in een gondel (LICHAAM_LOKAAL: de host-snapshot verplaatst zijn eigen lichaam dan niet terug, coopclient.js); bij de host staat hij stil bij
// de instap. Records zijn van hem, het ritje van €2 betaalt hij uit zijn eigen geld; het rad draait bij een gast al mee (coopextra3d.js syncGastKermis).
// De duels van Jelle (fierljeppen, de koe van Ome Jan, het skûtsje; golf2 p22b, #1583, #1585) ook: de hub van postgame.js draait bij elke speler zelf, met een eigen
// voertuig en physics op zijn eigen scherm (coopduel.js); zijn lichaam blijft daar lokaal (LICHAAM_LOKAAL) en de anderen zien hem bezig.
export const GAST_ACTIVITEITEN = new Set(['hengelen', 'pannenkoek', 'carillon', 'boeren', 'carbid', 'zwembad', 'hoogvlieger', 'vliegschool', 'waterski', 'voetbal', 'voetbaltraining', 'pg_fierljep', 'pg_koe', 'pg_skutsje', 'pg_foodtruck', 'geheimen', 'wandeling', 'snackketen', 'evenementen']); // pg_foodtruck (#1564): een gast doet zijn eigen dienst in zijn eigen snackwagen, met klanten van zijn eigen scherm en een kassa in zijn eigen geld; geheimen, wandeling, snackketen en evenementen (golf11, besluit 11): elke speler doet ze op zijn eigen scherm met zijn eigen vondsten, records, keten en teller; vliegschool (#1568): het menu en de uitslag zijn van de gast, de gastheer zet het toestel neer en rekent; voetbal: een gast speelt zijn eigen competitieronde en zijn eigen vriendschappelijke wedstrijd lokaal (#1567)
export const LICHAAM_LOKAAL = new Set(['zwembad', 'hoogvlieger', 'waterski', 'voetbal', 'pg_fierljep', 'pg_koe', 'pg_skutsje']);
export const activiteitMagLokaal = (id) => GAST_ACTIVITEITEN.has(id);
// Wat een gast aan de host meldt als hij zo'n activiteit speelt (alleen bij een wisseling; een oudere host negeert het bericht)
export const bezigEvent = (id) => ({ k: 'bezig', a: GAST_ACTIVITEITEN.has(id) ? id : null });
export const MELDING_ALLEEN_OPENER = 'Alleen bij wie het spel opende; doe intussen je eigen ding.';

// Een gast drukt mee op het paneel van de gastheer (#525): een keuze of een timing van een verhaalstap.
// Alleen de toetsen die de gastheer hem noemde komen door, zodat een gast geen willekeurige toets kan sturen.
export function paneelEvent(toets, paneel) {
  const mag = paneel && Array.isArray(paneel.toetsen) ? paneel.toetsen : null;
  const k = typeof toets === 'string' ? toets : '';
  if (!mag || !mag.includes(k)) return null;
  // Bij een timing gaat de balk mee zoals de gast hem zag (#525): zijn druk hoort bij die ronde en die
  // naaldstand. Zonder die twee beoordeelt de gastheer hem op zijn eigen latere beeld en telt een goede
  // druk als mis. Alleen bij een timing: een keuze heeft geen balk.
  const ev = { k: 'paneel', a: k };
  const nr = paneel && Number(paneel.nr), v = paneel && paneel.meter && Number(paneel.meter.v);
  if (Number.isInteger(nr) && nr > 0) ev.r = nr;
  if (Number.isFinite(v)) ev.v = Math.max(0, Math.min(1, v));
  return ev;
}
// G17 (#1460): een keuze-stemming buiten een scène (een meerkeuzebaan) heeft geen paneel in het scènebericht. Zolang de gast nog niet
// stemde en de stemming loopt, nemen de cijfertoetsen van de opties dan als stem: een paneel met alleen die toetsen. Anders null.
export function keuzePaneel(keuze, nu = 0) {
  if (!keuze || keuze.uitslag != null || keuze.eigen != null || !Array.isArray(keuze.opties) || !keuze.opties.length) return null;
  if (Number.isFinite(keuze.tot) && Number.isFinite(nu) && nu > keuze.tot) return null; // een stemming die nooit een uitslag kreeg houdt de toetsen niet vast
  return { soort: 'keuze', toetsen: keuze.opties.map((_, i) => String(i + 1)) };
}
// De eerste toets van het paneel die deze gast indrukte (dezelfde vorm als world.input, zonder DOM)
export function paneelToets(input, paneel) {
  if (!input || !paneel || !Array.isArray(paneel.toetsen) || !input.wasPressed) return null;
  for (const k of paneel.toetsen) if (input.wasPressed(k)) return k;
  return null;
}
// De gastheer leest de toets van een gast als zijn eigen antwoord. Dat gaat via een wachtrij en niet meteen in de
// invoer: de berichten van de gasten komen na de spellus van dit beeld binnen (main.js: tickCoopNet na
// updateGameplay, en daarna wist input.endFrame de toetsen), dus de stap leest hem aan het begin van het volgende
// beeld. Alleen de toetsen die het paneel van deze stap aanneemt komen door, en per gast hoogstens een keer per
// PANEEL_WACHT_S: een gast kan niet sneller drukken dan de gastheer zelf kan. `stap` is de lopende verhaalstap
// (missions.js activeStage), `sc` het scènebericht dat de gasten als laatste kregen (daar staat het paneel in).
// #686: bij een keuze is de druk geen eigen antwoord van de gastheer maar een stem; die telt coopnet.js
// (paneelGast) meteen in de groepsstemming en komt dus niet in deze wachtrij.
export const PANEEL_WACHT_S = 0.2;
// De stappen die een eigen paneel hebben waarop een gast kan meedrukken (#525): een keuze, een timing,
// de bakronde (bakeround.js) en de polsstokscène. De gastheer leest de druk als de zijne.
const PANEEL_SOORTEN = new Set(['choice', 'timing', 'bake', 'vault']);
export function paneelIndrukken(world, van, toets, stap, sc = null, balk = null) {
  if (!world || !stap || !PANEEL_SOORTEN.has(stap.kind)) return false;
  const paneel = sc && sc.paneel;
  if (!paneel || !Array.isArray(paneel.toetsen) || !paneel.toetsen.includes(toets)) return false;
  const inp = world.input;
  if (!inp || !inp._justPressed || world.paused || world.uiPaused) return false;
  const n = world.coopNet;
  if (!n || n.role !== 'host' || !(van >= 1)) return false;
  const nu = Number(world.time) || 0;
  const at = n.paneelAt || (n.paneelAt = {});
  if (nu - (at[van] ?? -Infinity) < PANEEL_WACHT_S) return false;
  at[van] = nu;
  // De ronde en de naaldstand die de gast zag, zoals hij ze meestuurde (#525). Onleesbaar of buiten bereik
  // betekent: geen balk, en dan beslist de gastheer op zijn eigen beeld zoals voorheen.
  const r = Number(balk && balk.r), v = Number(balk && balk.v);
  const druk = { van, toets, soort: stap.kind };
  if (Number.isInteger(r) && r > 0 && r < 1000) druk.r = r;
  if (Number.isFinite(v) && v >= 0 && v <= 1) druk.v = v;
  (world.coopPaneel || (world.coopPaneel = [])).push(druk);
  return true;
}
// De drukken van gasten die bij deze stap horen, en ze uit de wachtrij halen. Een druk voor een keuze komt nooit
// bij een timing terecht en andersom.
export function neemPaneelDruk(world, soort) {
  const q = world && world.coopPaneel;
  if (!Array.isArray(q) || !q.length) return [];
  const uit = [], rest = [];
  for (const d of q) { if (d && d.soort === soort) uit.push(d.toets); else rest.push(d); }
  world.coopPaneel = rest;
  return uit;
}
// De drukken op een timing van ronde `ronde` (#525). Een druk uit een ronde die al voorbij is, valt weg: de
// gast zag een andere balk dan die nu op het paneel staat, dus zijn druk zegt niets over deze ronde. Zo kan een
// te late druk de opdracht van de gastheer niet meer laten mislukken (stagetiming.js failAt).
export function neemTimingDruk(world, ronde) {
  const q = world && world.coopPaneel;
  if (!Array.isArray(q) || !q.length) return [];
  const uit = [], rest = [];
  for (const d of q) {
    if (!d || d.soort !== 'timing') { rest.push(d); continue; }
    if (d.r === ronde) uit.push({ toets: d.toets, v: d.v });
  }
  world.coopPaneel = rest;
  return uit;
}
// De toets van een gast bij de bakronde (#525). `seq` is de bakstand die de gast zag (bakeround.js): een druk
// uit een oude stand valt weg, zodat hij niet op de volgende ronde of een andere poging landt.
export function neemBakeDruk(world, seq) {
  const q = world && world.coopPaneel;
  if (!Array.isArray(q) || !q.length) return [];
  const uit = [], rest = [];
  for (const d of q) {
    if (!d || d.soort !== 'bake') { rest.push(d); continue; }
    if (d.r === seq) uit.push(d.toets);
  }
  world.coopPaneel = rest;
  return uit;
}
// De E-druk van een gast bij de polsstokscène (#525): alleen tellen in de fase die de gast zag.
export function neemVaultDruk(world, fase) {
  const q = world && world.coopPaneel;
  if (!Array.isArray(q) || !q.length) return [];
  const uit = [], rest = [];
  for (const d of q) {
    if (!d || d.soort !== 'vault') { rest.push(d); continue; }
    if (d.r === fase) uit.push(d.toets);
  }
  world.coopPaneel = rest;
  return uit;
}
// De bakdrukken van een vorige stand weggooien als de stap stopt (#525); anders groeit de wachtrij door.
// Alleen dit bestand schrijft world.coopPaneel (scripts/world_eigenaar.json).
export function vergeetBakeDruk(world) {
  const q = world && world.coopPaneel;
  if (!Array.isArray(q)) return;
  world.coopPaneel = q.filter((d) => !d || d.soort !== 'bake');
}

export const MELDING_WINKEL = (naam) => `${naam}: dat kan alleen in je eigen spel.`;

// Een gast begint zijn eigen opdracht niet vanuit de telefoon of het menu: zijn scherm is een dunne client en de
// opdracht moet in de wereld van wie het spel opende lopen. Hij vraagt hem bij het startpunt met E (#452).
export const MISSIE_VIA_STARTPUNT = 'Samen spelen: ga naar het startpunt van je opdracht en druk daar op {E} om hem te vragen.';
export const missieMagVanuitMenu = (world) => !world || world.coopRole !== 'client';

// De tabel van de regels (docs/COOP-GAST.md en de tests lezen hem). mag: ja | nee | deels
export const GAST_REGELS = [
  { actie: 'lopen', mag: 'ja', regel: 'Lopen en rennen zoals altijd.' },
  { actie: 'winkelen', mag: 'ja', regel: 'Winkels met spullen voor jezelf (kleding, kapper, tabak en loterij, avondwinkel, snackbar, woonwarenhuis) en automaten: op je eigen scherm, met je eigen geld; wat je koopt is van jou en gaat in je eigen opgeslagen spel.' },
  // S15 en G17 (#1460): de telefoon is geen "deels" meer (register: activiteit telefoon werkt)
  { actie: 'telefoon', mag: 'ja', regel: 'Je telefoon is van jezelf en loopt op je eigen scherm: berichten, meldingen, Kiekdoar en de nieuwsticker, met de wereld van wie het spel opende als nieuws (bruggen, sterren, evenementen). Wat je leest en tikt blijft in je eigen opslag; er gaat niets over het net. Een opdracht start je bij het startpunt (zie Missies).' },
  { actie: 'eten', mag: 'ja', regel: 'Eten en drinken bij een horecaplek en de muurkroket: met je eigen geld en je eigen gezondheid.' },
  { actie: 'voertuig-kopen', mag: 'ja', regel: 'Voertuigen, boten en helikopters koop je bij een dealer voor je eigen collectie (je eigen geld, je eigen garage); in de wereld van de ander komen ze via de bezorging, met jouw rechten. Wapens koop je ook zelf, met je eigen geld (#1560).' },
  { actie: 'tuning', mag: 'ja', regel: 'Tunen en onderdelen doe je in een werkplaats op wat in je eigen collectie staat; het uiterlijk en de onderdelen reizen mee bij de volgende bezorging. Een boot of helikopter laat je hier nog niet tunen.' },
  { actie: 'bijrijden', mag: 'ja', regel: 'De eerste gast (Tessa) stapt zelf in met E als wie het spel opende in een voertuig zit en dicht bij is (ze gaat niet vanzelf mee); met E stap je uit (als het voertuig bijna stilstaat). In een vliegtuig of helikopter rijd je als passagier mee, nooit als piloot; uitstappen kan daar alleen op de grond, bij bijna stilstand. Blijft ze te ver achter, dan rijdt ze na een paar seconden mee. De derde en vierde speler stappen ook met E in (auto: drie extra plekken, bus: zes) en zijn dan niet meer te zien; fietsen, scooters, vliegtuigen en helikopters hebben geen plek voor hen.' },
  { actie: 'sturen', mag: 'deels', regel: 'Met Y (controller: D-pad omhoog) geeft de bestuurder het stuur aan zijn bijrijder (en neemt het terug); de bijrijder kan met Y om het stuur vragen. De bestuurder blijft de bestuurder: schade en politie zijn van hem. Rijdt een gast, dan vraagt wie meerijdt (ook wie het spel opende) met Y om het stuur en geeft de gast het met Y door; schade en politie gaan dan met het stuur mee.' },
  { actie: 'eigen-voertuig', mag: 'deels', regel: 'Met E bij een vrij voertuig (geparkeerde auto, fiets, scooter, boot) stap je in als bestuurder en met E bij bijna stilstand weer uit; een vrije helikopter of een vliegtuig ook (#525), niet een van wie het spel opende. Schade, politie en diefstal zijn van jou.' },
  { actie: 'gesprekken', mag: 'ja', regel: 'Gesprekken zijn voor iedereen gelijk: het gebabbel en de roepjes van voorbijgangers, winkelpersoneel en personages zie en hoor je op je eigen scherm (tekstbel en stem, uit dezelfde wereld). Een keuzegesprek in een verhaalopdracht beantwoord je zelf met de groep ({J} of {N}, #686), en een gesprek thuis of in je eigen kamer voer je alleen in je eigen spel, met je eigen keuzes en je eigen voortgang. Er is geen gesprek dat alleen wie het spel opende kan voeren, en een gesprek raakt de verhaalstand van niemand anders.' },
  { actie: 'bijbanen', mag: 'deels', regel: 'Taxi, bezorgen, de krantenwijk, de vrachtrit, de rondvaart, de ontspannen rondvaart, de veerdienst, de rechtbank, het cabaret, het loket, de snackoverlast, de tjalke, de bietenoogst, het studentenfeest, de boerenmarktkraam en de toeristengids doe je samen (coopbijbaan.js): druk {E} bij het startpunt en wie het spel opende start de baan voor je; de anderen, ook wie het spel opende, krijgen "Meedoen?" (J of N, zonder antwoord kijk je mee, geen late instap; wie het spel opende en N zegt krijgt geen loon). Je ziet doel en marker, helpt als passagier (taxi, rondvaart, veerdienst), tweede bezorger, krantengooier of bijrijder (E bij laden en lossen), zit als tweede jurylid in de rechtbank (één fout antwoord telt dan niet), of helpt met E als mede-optreder (cabaret), tweede balie (loket), handhaver (snackoverlast), bemanning (tjalke) of helper op de akker (bietenoogst), tweede barkeeper (studentenfeest), kraamhulp (boerenmarktkraam) of mede-gids (toeristengids), en krijgt bij elke ronde de volledige beloning in je eigen geld en loopbaan. Ook de andere bijbanen doe je zo samen, met een eigen rol en beloning.' },
  { actie: 'hengelen', mag: 'ja', regel: 'Hengelen aan elk water ({I}) en de wedstrijd in Meerstad ({E}): de minigame draait op je eigen scherm; wat je vangt komt in je eigen visboek, de loopbaan en je eigen geld. Er verdwijnt geen vis uit de wereld van wie het spel opende. Je blijft staan (of zit in de boot, als die stilligt); de anderen zien je met een hengel.' },
  { actie: 'wapens', mag: 'ja', regel: 'Een wapen dat je in je eigen spel hebt ({1} tot {4} of {WHEEL}, {LMB} om te slaan of te schieten): wie het spel opende rekent je slag of schot uit vanuit je lichaam, met de schade en de kogels van dat wapen en met jouw patronen. Schade en misdaad tellen bij jou; de anderen zien het wapen in je hand. Spuiten en gooien (waterpistool, carbidbus, vuurwerk) kan alleen in je eigen spel.' },
  { actie: 'boerderij', mag: 'ja', regel: 'Je eigen akker (pauzemenu, Boerderij): je gewas groeit ook terwijl je meespeelt, je kiest gewassen en koopt machines met je eigen geld. De bijbaan op het land doe je op je eigen scherm: sta op je akker bij Hoogkerk en druk {E} (boerderijgast.js), houd de balk in het midden met {SPACE}. Het materiaal betaal je zelf, de oogst en de punten gaan naar je eigen boerderij. Oogst afleveren en gekochte velden oogsten laat je via het menu door de loonwerker doen; je eigen trekkers komen niet in de wereld van wie het spel opende. Op zijn akker mag je wel zijn machines besturen: koppelen, hef en aftakas gaan vanzelf en je krijgt het loonwerkdeel (boerderijwereld.js).' },
  { actie: 'minigames', mag: 'deels', regel: 'Pannenkoeken bakken, de beiaard en carbid schieten speel je zelf, op je eigen scherm. De kartbaan, discgolf, pitch en put, de klimtoren en padel start iedereen: druk {E} bij het startpunt, wie het spel opende voert het verzoek uit en alle anderen, ook hij, krijgen "Meedoen?" (J of N; geen antwoord is nee). Zwemmen in het zwembad en een ritje in het reuzenrad doe je ook zelf: je zwemt of zweeft op je eigen scherm, de anderen zien je bij de instap staan. De botsauto\'s op de kermis start iedereen (E bij de kassa): wie J zegt rijdt een eigen botsauto tegen de anderen en de AI, met eigen punten en een eigen prijs. De heli-ringtocht start iedereen (E bij het UMCG-dek): wie J zegt vliegt een eigen heli door dezelfde ringen, met een eigen plek en een eigen prijs. Ook de vliegles volg je zelf: je eigen toestel, menu en uitslag (#1568).' },
  { actie: 'moeilijkheid', mag: 'deels', regel: 'De wereld, dus de politie en het verkeer, is een gezamenlijke keuze en geen recht van wie het spel opende: met meer spelers vraagt een wijziging van het niveau of van een wereldoptie akkoord van de groep (ja of nee, 20 seconden, geen antwoord is nee, dezelfde stemming als slapen; difficultyvote.js). Een gast stelt het net zo goed voor: zijn eigen deel verandert meteen, en politie en verkeer gaan als voorstel naar wie het spel opende. Die legt het de groep voor en stemt zelf ook met ja of nee; de gast die het vroeg telt als ja. Het niveau waarmee de wereld draait staat bij Instellingen, Moeilijkheid en in de sessie. Wat van jezelf is, volgt het niveau van je eigen spel en vraagt niemand iets: schade aan jezelf en aan je voertuig, rij-assist, quicktime-events, hints, tijd en medailles, de beloning van missies, de boete bij aanhouding en de wedstrijd in het voetbal. De tijdsdoelen van missies zijn haalbaar gehouden voor iedereen (scripts/missie_haalbaarheid_audit.mjs), per speler voortgang (#429). Een gast kiest dus zelf hoe pittig zijn eigen deel is, zonder dat de wereld van een ander verandert. Het niveau van de wereld staat in de wachtkamer, de sessielijst en het sessiepaneel ("Wereld: Standaard"), ook nadat je meedoet; het gaat als optioneel veld mee (geen IP-adres, geen naam), dus een oudere versie toont of verstuurt het gewoon niet.' },
  { actie: 'missies', mag: 'deels', regel: 'Een verhaalopdracht speelt wie hem startte, samen met wie J zei bij "Meedoen?": je krijgt dan je volledige beloning in je eigen geld en de stap telt in je eigen verhaal. Je kunt zelf ook een opdracht starten: sta bij het startpunt en druk daar op E; die loopt naast een opdracht van een ander. Aan de telefoon of in het menu kies je je opdracht (doel en route, zoals bij ieder ander); beginnen doe je bij het startpunt met E. Een filmpje overslaan voor iedereen is een voorstel aan de groep (ja of nee, 20 seconden): druk {O} of houd {SPACE} vast als je het filmpje ook voor de anderen wilt overslaan; jij kunt je eigen weergave altijd overslaan met {SPACE} vasthouden. Een verhaalstap overslaan met {O} is ook een voorstel aan de groep (ja of nee, 20 seconden), voor elke speler hetzelfde.' },
];

// De camera van een gast draait met de muis (#388). Een gast draait updateGameplay niet, dus de camerahoek op de grond die player.js
// bijhoudt (MOUSE_TURN_PER_PX) bleef staan: de camera kon niet draaien. Zelfde formule, hier puur en getest.
export const MUIS_DRAAI_PER_PX = 0.0025;
// Dezelfde grens als de camera van de gastheer (scene3d.js PITCH_LOOK_MIN/MAX_DEG), want de stand komt daar terecht.
export const KIJK_MIN_RAD = (-16 * Math.PI) / 180;
export const KIJK_MAX_RAD = (60 * Math.PI) / 180;
export const KIJK_STANDAARD = (0.2 * Math.PI) / 180;
// Een gast leest de muis in updateGameplay, maar de camera (update3D) draait pas na input.endFrame, dat mouse.dy op nul
// zet: de gast kon dus niet omhoog of omlaag kijken (#434). Hij telt de beweging van dit beeld zelf op en zet die op
// nul, zodat de camera hem één keer leest. In een voertuig doet de camera het zelf, net als bij de gastheer.
export function gastKijkHoogte(world, dy, gevoeligheid = 1) {
  const d = Number.isFinite(dy) ? dy : 0;
  const m = world.input && world.input.mouse;
  if (m && d) m.dy = 0;
  if (!world || world.coopInVoertuig || !d) return;
  const g = Number.isFinite(gevoeligheid) ? gevoeligheid : 1;
  const nu = (Number.isFinite(world.coopKijkPitch) ? world.coopKijkPitch : KIJK_STANDAARD) + d * MUIS_DRAAI_PER_PX * g;
  world.coopKijkPitch = Math.max(KIJK_MIN_RAD, Math.min(KIJK_MAX_RAD, nu));
}
export function gastKijkHoek(camYaw, dx, gevoeligheid = 1) {
  const a = Number.isFinite(camYaw) ? camYaw : 0;
  const d = Number.isFinite(dx) ? dx : 0, g = Number.isFinite(gevoeligheid) ? gevoeligheid : 1;
  const r = a + d * MUIS_DRAAI_PER_PX * g;
  return Math.atan2(Math.sin(r), Math.cos(r));
}

// Een voertuig staat bijna stil: dan kan een bijrijder veilig uitstappen. Een vliegtuig of helikopter alleen op de grond:
// in de lucht blijft de gast aan boord, ook als het toestel even stilhangt (#492).
export const UITSTAP_MAX_SNELHEID = 2;
export const kanUitstappen = (v) => {
  if (!v || Math.abs(v.speed || 0) > UITSTAP_MAX_SNELHEID) return false;
  if (v.isHeli || v.isPlane || v.isBalloon) return v.onGround === true;
  return true;
};

// De dubbele druk bij vertraging (F3u, F3w, #1460): een gast drukt E (of O), ziet het gevolg door de vertraging van het net nog niet
// en drukt nog eens. Die tweede druk kwam bij de gastheer aan als het al gebeurd was en draaide het terug (instappen en meteen weer
// uitstappen, de deuren open en meteen weer dicht) of deed al de volgende stap (na het lossen van een werktuig meteen uitstappen). Een
// druk binnen deze tijd na de vorige druk die iets omzette, plus de rondgang (rtt) van zijn verbinding, is dezelfde druk: de gastheer
// doet niets. Seconden op de klok van de gastheer (world.time). Eén helper voor elke wisselactie, geen eigen kopie per actie.
export const INSTAP_DEMPING_S = 1.5;
export const DEMPING_RTT_MAX_S = 1.5; // een rtt boven deze waarde is een hapering, geen vertraging om op te wachten
// De rondgang van de verbinding van een gast bij de gastheer (s, begrensd); 0 als die niet bekend is (een test zonder net).
export function gastRtt(world, slot) {
  const n = world && world.coopNet, ses = n && n.hub && n.hub.sessions && n.hub.sessions.get && n.hub.sessions.get(slot);
  return ses && Number.isFinite(ses.rtt) ? Math.min(DEMPING_RTT_MAX_S, Math.max(0, ses.rtt)) : 0;
}
// Is een druk nu dezelfde als de druk op tijdstip t (world.time) van deze gast?
export function zelfdeDruk(world, slot, t) {
  if (!world || !Number.isFinite(t) || !Number.isFinite(world.time)) return false;
  const sinds = world.time - t;
  return sinds >= 0 && sinds < INSTAP_DEMPING_S + gastRtt(world, slot);
}
// De laatste druk van een gast die iets omzette, per soort ('e': in- of uitstappen en de E-acties; 'deur': de deuren van de bus).
const drukKey = (slot, soort) => `${soort}${slot}`;
export function onthoudDruk(world, slot, soort = 'e') {
  if (!world || !(slot > 0) || !Number.isFinite(world.time)) return;
  (world.coopDrukT || (world.coopDrukT = {}))[drukKey(slot, soort)] = world.time;
}
export const recenteDruk = (world, slot, soort = 'e') => !!world && !!world.coopDrukT && zelfdeDruk(world, slot, world.coopDrukT[drukKey(slot, soort)]);
// Iets anders dan zijn eigen druk zette hem eruit (wegvallen, een wrak): de volgende druk is weer een nieuwe.
export function vergeetDruk(world, slot, soort = 'e') { if (world && world.coopDrukT) delete world.coopDrukT[drukKey(slot, soort)]; }

// Het stuur: hoe lang een verzoek van de bijrijder blijft staan voor de bestuurder (s)
export const WIEL_VERZOEK_S = 12;

// De invoer van de bijrijder (stick en knoppen van het net) als invoer voor het voertuig van de bestuurder:
// zelfde vorm als world.input (axis, isDown, wasPressed). bit 1 = rennen (hier: sprinten op een fiets), bit 2 = handrem.
// golf4-g1 (B1): de overige bits zijn achter het stuur de toeter, de fietstruc, de richtingaanwijzers en het schakelen
// (multiplayerdrivebuttons.js). taps: wat de gast dit beeld indrukte ({ '[': true, '.': true, ... } uit driveTaps); zonder taps
// drukt hij niets in, zoals voorheen.
export function wielInvoer(r, taps = null) {
  const mx = r && Number.isFinite(r.mx) ? Math.max(-1, Math.min(1, r.mx)) : 0;
  const my = r && Number.isFinite(r.my) ? Math.max(-1, Math.min(1, r.my)) : 0;
  const b = (r && r.buttons) | 0;
  return {
    axis: () => [mx, my],
    isDown: (k) => (k === ' ' ? !!(b & 2) : k === 'shift' ? !!(b & 1) : k === 'control' ? !!(b & 8) : k === 'h' ? !!(b & DRIVE_HORN) :
      k === 'w' || k === 'arrowup' ? my < -0.3 : k === 's' || k === 'arrowdown' ? my > 0.3 :
      k === 'a' || k === 'arrowleft' ? mx < -0.3 : k === 'd' || k === 'arrowright' ? mx > 0.3 : false),
    wasPressed: (k) => !!(taps && taps[k]),
    consume: (k) => { if (taps) delete taps[k]; },
  };
}

// De duifmodus (#525) met meespelers (G17, #1460): de gasten sturen mee, maar nemen de duif niet over. Spatie (klapwiek) en Shift
// (duik) tellen als de eigenaar OF een meesturende gast ze indrukt; de as is die van de eigenaar zodra hij stuurt, anders die van de
// eerste meesturende gast. Een gast die in een voertuig zit of een eigen activiteit doet (coopBezigVan) stuurt niet mee: zijn toetsen
// zijn dan van wat hij zelf doet. Eerst nam plek 1 de as, Spatie en Shift altijd over, ook als hij iets anders deed. host = world.input.
const BEWEEGT = (a) => Array.isArray(a) && (Math.abs(a[0]) > 0.05 || Math.abs(a[1]) > 0.05);
export function duifMeeInvoer(host, figs = {}, bezigVan = {}) {
  const gasten = Object.values(figs || {}).filter((f) => f && f.slot >= 1 && f.input && !f.inVeh && !f.inVehicle && !(bezigVan && bezigVan[f.slot]))
    .sort((a, b) => a.slot - b.slot).map((f) => wielInvoer(f.input));
  if (!gasten.length || !host) return host;
  return {
    axis: () => { const h = host.axis ? host.axis() : [0, 0]; if (BEWEEGT(h)) return h; for (const g of gasten) { const a = g.axis(); if (BEWEEGT(a)) return a; } return h; },
    isDown: (k) => (k === ' ' || k === 'shift' ? !!host.isDown(k) || gasten.some((g) => g.isDown(k)) : host.isDown(k)),
    wasPressed: (k) => host.wasPressed(k),
    consume: (k) => host.consume(k),
    lookActive: () => (host.lookActive ? host.lookActive() : false),
    look: (...a) => (host.look ? host.look(...a) : undefined),
  };
}

// De invoer voor het voertuig dat een gast bestuurt: het stuur dat hij kreeg, of (bij een
// vliegtuig of heli) zijn eigen plek in dat voertuig; anders de invoer van de gastheer.
// world.coopFigures is een object per plek ({ slot: figuur }, coopclient.js), geen array: alleen
// de gasten zijn kandidaten en plek 0 zit er niet in (#555).
export function bestuurInvoer(world, v = null) {
  if (!world) return null;
  const figs = world.coopFigures || {};
  const kandidaten = world.coopWielSlot != null ? [figs[world.coopWielSlot]] : Object.values(figs).filter((f) => f && f.slot >= 1);
  for (const f of kandidaten) if (f && f.input && (!v || f.inVeh === v || f.inVehicle === v)) return wielInvoer(f.input);
  return world.input;
}

// De knoppen die een gast naar de host stuurt: bit 0 rennen, bit 1 handrem
export const knoppen = (rennen, handrem) => (rennen ? 1 : 0) | (handrem ? 2 : 0);

// Wat de bijrijder te lezen krijgt als de host het stuur geeft of terugneemt
// de toets voor het stuur-gebaar: Y op het toetsenbord, D-pad omhoog met een controller
const wielToets = () => (typeof document !== 'undefined' && document.documentElement && document.documentElement.classList.contains('pad-active') ? 'D-pad omhoog' : 'Y');
export const WIEL_TEKST = {
  gekregen: (naam) => `${naam} geeft je het stuur. ${wielToets()} om het terug te geven.`,
  terug: (naam) => `${naam} neemt het stuur terug.`,
  gevraagd: 'Je vraagt om het stuur.',
  geen: 'Alleen als bijrijder kun je om het stuur vragen.',
};
export const WIEL_HOST_TEKST = {
  gevraagd: (naam) => `${naam} vraagt om het stuur. ${wielToets()} om te geven.`,
  gegeven: (naam) => `Je geeft ${naam} het stuur. ${wielToets()} om het terug te nemen.`,
  terug: (naam) => `Je neemt het stuur terug van ${naam}.`,
};



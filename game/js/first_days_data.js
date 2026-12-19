// Verhaaldiepte H1 (Verhuisdag), H2 (De straat) en H4 (Het eerste Noorden), 29-11 (docs/VERHAAL-DIEPTE-PLAN-29-11.md): 24 extra SPEELBARE stappen met
// de voorvoegsels h1x-, h2x- en h4x-. Acht daarvan zijn korte reisscènes (docs/verhaal/nieuw/09-script-diepte-begin.md, regie in cutscenes_first_days.js),
// zes zijn bijbaanblokken (goal sideJob met `rounds`: de speler speelt de rondes), zes zijn verkenningen (goal landmarks: n nieuwe herkenningspunten
// binnen r m van een plek). Eén gegevensbron voor alle lagen, zodat de gedeelde bestanden klein blijven: de stappen (storyarc_nieuw.js), het plan
// (storysteps.js), het doel in de balk (stepdoel.js) en de migratieankers (storylegacy.js). Pure data, zonder imports: ook Node-veilig.
// De poort van het Loket (M03) en het aanbod van de vroege loopbaan blijven zoals ze zijn: alles hier komt eerder in de hoofdlijn of ervoor.
// Toegevoegde stappen zonder beloning, kosten of ontgrendeling, met migratie voor oude saves (added: true, mootAfter): een oude save voorbij het
// invoegpunt telt ze als gedaan. De bijbaan staat open zolang de stap loopt (`proeverij`), daarna blijft hij open omdat de speler hem gespeeld heeft.
// Geld: een bijbaanronde levert het gewone bijbaanbedrag (sidejobs.js), geen eigen beloning; H1 en H2 samen ca. 25 rondes, ruim onder de geldcurve van SPEELDUUR-29-11.
// Samen spelen: een stap is per speler (#429); de rondes en herkenningspunten staan in het eigen spel van wie ze speelt (geld en album per speler),
// een gast die later aansluit speelt ze op zijn eigen voortgang, en de wereld van de host verandert er niet door.
import { FLAT_AT } from './flat_location.js';

const side = (job, rounds) => ({ type: 'sideJob', job, rounds, proeverij: true });
const reis = (to, at, r, scene) => ({ type: 'reis', to, at, r, scene });
const verken = (to, at, r, n) => ({ type: 'landmarks', to, at, r, n });

const VISMARKT = [53.21747, 6.56546];
const POLITIE = [53.21569, 6.57254];
const LOKET = [53.21788, 6.56614];
const BEPPE = [53.24027, 6.4947];
const ERF = [53.39508, 6.54032];
const DIJK = [53.39587, 6.54158];
const WARFFUM = [53.39193, 6.56081];

// Elke stap: slot (waar hij in STEPS komt), ch, area, part, titel, doel (balk, <= 44 tekens), goal, lead en done (telefoonregels, stil), plan (storysteps.js)
// en anker (oude volgorde voor saves van voor deze stappen).
const ENTRIES = [
  // ---- H1 Verhuisdag
  { id: 'h1x-flat', slot: 'h1Flat', ch: 1, area: 'stad', part: 'kop', titel: 'De flat is nog kaal', doel: 'Praat met Tessa bij de flat in Paddepoel',
    goal: reis('de flat in Paddepoel', FLAT_AT, 250, 'h1x-flat'), scene: true, lead: ['A', 'We staan met de laatste dozen voor ons portiek. De flat is nog kaal: ga mee naar boven, dan richten we hem in.'],
    plan: ['Loop terug naar de flat en richt hem samen in.', 'Een matras, drie dozen, de pot mosterd van Oma en het kaartje van de Kiezelweek: de flat begint kaal.', null, 'De flat is kaal; het kaartje van de Kiezelweek en de mosterd van Oma hangen of staan er al.'], anker: ['M00', 0.4] },
  { id: 'h1x-bakkie', slot: 'h1Bakkie', ch: 1, area: 'stad', part: 'kop', titel: 'De tweede ronde van het bakkie', doel: 'Ga naar Berend op de Vismarkt',
    goal: reis('de Vismarkt', VISMARKT, 200, 'h1x-bakkie'), scene: true, lead: ['T', 'Berend belde: hij wil dat we het bakkie nog een keer rijden, zonder stopwatch. Hij staat op de Vismarkt.'],
    plan: ['Ga naar Berend op de Vismarkt.', 'De tegenhanger van de bakkiestunt: zonder klok, maar met lading; Berend wil zien hoe ze rijden als er iets kan breken.', null, 'Berend vertrouwt hen een verhuisrit toe.'], anker: ['M01', 0.5] },
  { id: 'h1x-bakkierit', slot: 'h1Bakkie', ch: 1, area: 'stad', part: 'kop', titel: 'Een bank, twee stoelen en een kast', doel: 'Rij twee verhuisrondes met het verhuisbusje',
    goal: side('verhuizing', 2), lead: ['A', 'Een kast past niet in het bakkie. Berend regelde een verhuisbusje voor de studenten van de Kiezelweek: twee rondes, rustig rijden, niets breken.'], done: ['T', 'Twee rondes en niets gebroken. Berend zegt dat we de sleutel van het bakkie mogen houden tot zondag.'],
    plan: ['Rij twee verhuisrondes met het verhuisbusje.', 'Speelblok: studenten van de Kiezelweek verhuizen met het verhuisbusje, zonder klok (bijbaan Kiezelweek-verhuizer); in het bakkie past geen kast.', null, 'Rijden met lading is iets anders dan rijden met een klok.'], anker: ['M01', 0.6] },
  { id: 'h1x-kopieer', slot: 'h1Kopieer', ch: 1, area: 'stad', part: 'kop', titel: 'Drie kopieerklussen', doel: 'Bezorg drie rondes voor Sjabbe',
    goal: side('bezorger', 3), lead: ['A', 'Sjabbe heeft na de kopieermachine nog drie bijbanen liggen. Drie bezorgrondes voor hem: eerst het warme, dan de rest.'], done: ['T', 'Drie rondes bezorgd. Sjabbe zei niets, maar legde een briefje op de bus: Goed gedaan.'],
    plan: ['Bezorg drie rondes voor Sjabbe.', 'De eerste echte bijbaan: de kopieermachine was de proef, nu volgen drie bezorgrondes met afrekening.', null, 'Bijbanen levert geld op, en Sjabbe is iemand die je kunt vragen.'], anker: ['N1', 0.5] },
  { id: 'h1x-verken', slot: 'h1Verken', ch: 1, area: 'westerkwartier', part: 'kop', titel: 'De polder rond Beppe', doel: 'Verken vier plekken in de polder bij Beppe',
    goal: verken('de polder rond Beppe', BEPPE, 3000, 4), lead: ['T', 'Beppe zegt dat je de streek pas kent als je hem gelopen hebt. Zoek vier herkenningspunten in de polder en het Westerkwartier rond haar huis.'], done: ['A', 'Vier plekken gevonden. Beppe weet nu waar we geweest zijn zonder dat we het haar vertelden.'],
    plan: ['Zoek vier herkenningspunten rond Beppe.', 'Een vrije verkenning van polder en Westerkwartier, met Beppe als vaste plek om naar terug te keren.', null, 'Het land rond Beppe is groter dan haar keuken.'], anker: ['N3', 0.5] },
  // ---- H2 De straat
  { id: 'h2x-slalom', slot: 'h2Slalom', ch: 2, area: 'stad', part: 'kop', titel: 'De stoep vrijmaken', doel: 'Ruim drie rondes fietsen op bij het depot',
    goal: side('fietsdepot', 3), lead: ['T', 'De scooters van Sander staan nog half op de stoep. Het fietsdepot zoekt iemand die opruimt: drie rondes, zonder te slalommen.'], done: ['A', 'De stoep is vrij. Sander keek er vanaf zijn scooter naar en zei niets.'],
    plan: ['Ruim drie rondes op bij het fietsdepot.', 'Speelblok: wegzetten wat de stoep blokkeert (bijbaan Fietsdepot), met afrekening.', null, 'Sander blijft hen pesten; opruimen werkt beter dan klagen.'], anker: ['N2', 0.6] },
  { id: 'h2x-stempel', slot: 'h2Stempel', ch: 2, area: 'stad', part: 'kop', titel: 'De stempelkaart', doel: 'Ga naar Hoofdagent Wolthuis',
    goal: reis('het politiebureau', POLITIE, 250, 'h2x-stempel'), scene: true, lead: ['A', 'De bon is betaald, maar Hoofdagent Wolthuis wil ons nog spreken. Ze staat voor het bureau met een kaart.'],
    plan: ['Ga naar Hoofdagent Wolthuis bij het bureau.', 'De parkeerbon als missie: ze geeft een stempelkaart met vier lege vakjes, de stad is de route.', null, 'Elke centimeter telt voor de hoofdagent.'], anker: ['N4', 0.6] },
  { id: 'h2x-route', slot: 'h2Stempel', ch: 2, area: 'stad', part: 'kop', titel: 'De stempelroute', doel: 'Haal vier stempels langs kerken en torens',
    goal: verken('de stempelroute door het centrum', POLITIE, 800, 4), lead: ['T', 'De stempelkaart heeft vier vakjes: een kerk, een toren, een borg en een vierde plek naar keuze. Loop of rijd langs vier plekken in het centrum.'], done: ['A', 'Vier stempels. Wolthuis controleerde de afdruk twee keer en vond hem goed.'],
    plan: ['Haal vier stempels langs kerken en torens.', 'Wandelen met een stempelkaart: vier herkenningspunten in het centrum, tegen de klok van Wolthuis.', null, 'Het centrum heeft meer te bieden dan de Grote Markt.'], anker: ['N4', 0.7] },
  { id: 'h2x-proefrit', slot: 'h2Na', ch: 2, area: 'stad', part: 'kop', titel: 'De proefrit', doel: 'Rij drie taxiritten als proef',
    goal: side('taxi', 3), lead: ['A', 'Een taxicentrale laat nieuwe chauffeurs eerst drie ritten rijden voor ze de wagen krijgen. Drie ritten: ophalen, wegbrengen, afrekenen. Het taxibordje staat op je kaart: loop erheen en begin daar. Dit is nog maar een proef, je kunt altijd stoppen.'], done: ['T', 'Drie ritten, geen klachten. De centrale zegt dat de wagen later beschikbaar komt.'],
    plan: ['Rij drie taxiritten als proef.', 'Taxi in drie rondes: klanten ophalen en afzetten, de eerste afrekening van een echt vak.', null, 'Taxi rijden is meer dan rijden alleen.'], anker: ['N4', 0.8] },
  { id: 'h2x-duif', slot: 'h2Na', ch: 2, area: 'stad', part: 'kop', titel: 'De duif van Veldkamp', doel: 'Ga naar Veldkamp voor de flat',
    goal: reis('de flat in Paddepoel', FLAT_AT, 250, 'h2x-duif'), scene: true, lead: ['T', 'Veldkamp zit voor het portiek met zijn duif. Hij wil iets laten zien. Even naar huis.'],
    plan: ['Ga naar Veldkamp bij het portiek.', 'Veldkamp en zijn duif: hij laat zien welke torens de duif langs vliegt; Sander staat er filmend naast.', null, 'Veldkamp zegt altijd Zo en weet alles van de wijk.'], anker: ['N4', 0.85] },
  { id: 'h2x-paddepoel', slot: 'h2Na', ch: 2, area: 'stad', part: 'kop', titel: 'Paddepoel rond de duif', doel: 'Volg de duif langs drie plekken in Paddepoel',
    goal: verken('Paddepoel rond de flat', FLAT_AT, 1500, 3), lead: ['A', 'Veldkamps duif vliegt dezelfde ronde elke avond. Loop mee langs drie plekken in Paddepoel en kijk omhoog.'], done: ['T', 'Drie plekken. De wijk is niet zo grijs als hij lijkt.'],
    plan: ['Volg de duif langs drie plekken in Paddepoel.', 'Een korte verkenning van de eigen wijk met drie herkenningspunten.', null, 'Paddepoel heeft eigen torens en een duif die de weg weet.'], anker: ['N4', 0.9] },
  { id: 'h2x-loket', slot: 'h2Na', ch: 2, area: 'stad', part: 'kop', titel: 'Het Loket in de ochtend', doel: 'Ga naar het Loket aan de Grote Markt',
    goal: reis('het Loket bij de Grote Markt', LOKET, 200, 'h2x-loket'), scene: true, lead: ['T', 'Formulier veertien-B moet bij het Loket. Er staat een rij. Ga maar vast, ik haal koffie.'],
    plan: ['Ga naar het Loket aan de Grote Markt.', 'Jelle achter de balie met zijn stempels en de regel van zes weken, vlak voor het werkbewijs.', null, 'Het Loket vraagt zes weken geduld en veel stempels.'], anker: ['N4', 0.95] },
  // ---- H4 Het eerste Noorden
  { id: 'h4x-wierde', slot: 'h4Wierde', ch: 4, area: 'hogeland', part: 'romp', titel: 'De wierde achter de eieren', doel: 'Zoek twee plekken rond de wierde',
    goal: verken('de wierde rond Zeldenrust', DIJK, 1500, 2), lead: ['A', 'Geesje zegt dat de eieren van de wierde komen. Loop de dijk en de wierde rond en zoek twee plekken waar het land hoger ligt.'], done: ['T', 'Twee plekken. Het land hier ligt hoger dan het lijkt, dat zeggen ze ook van de mensen.'],
    plan: ['Zoek twee plekken rond de wierde bij Zeldenrust.', 'Een tweede fase van de eierroute: de wierde en de dijk verkennen.', null, 'De wierde is een eeuwenoude hoogte in een vlak land.'], anker: null },
  { id: 'h4x-melken', slot: 'h4Eind', ch: 4, area: 'hogeland', part: 'romp', titel: 'Tessa melkt, Tammo valt', doel: 'Ga naar het erf van hoeve Zeldenrust',
    goal: reis('het erf van hoeve Zeldenrust', ERF, 250, 'h4x-melken'), scene: true, lead: ['A', 'Oom Hindrik zei dat het melktijd is. Kom naar het erf, dan laat ik zien hoe het gaat.'],
    plan: ['Ga naar het erf voor de avondmelk.', 'Tessa melkt, Tammo kijkt en valt in de sloot; Oom Hindrik geeft het eerste echte compliment.', null, 'Melken is knijpen, niet trekken, en de sloot ligt er al eeuwen.'], anker: null },
  { id: 'h4x-melkwerk', slot: 'h4Eind', ch: 4, area: 'hogeland', part: 'romp', titel: 'Een middag op het erf', doel: 'Werk twee rondes op de boerderij',
    goal: side('boerderij', 2), lead: ['T', 'Oom Hindrik laat ons een middag meedraaien: koeien, hekken, emmers. Twee rondes werk op de boerderij.'], done: ['A', 'Twee rondes erf. Hindrik zei Niet slecht, en dat is bij hem een lofzang.'],
    plan: ['Werk twee rondes op de boerderij.', 'Speelblok: koeien, hekken en emmers op het erf van Zeldenrust (bijbaan Boerderij).', null, 'Oom Hindrik zegt Niet slecht als lof.'], anker: null },
  { id: 'h4x-dijk', slot: 'h4Eind', ch: 4, area: 'hogeland', part: 'romp', titel: 'Doar achter is niks meer', doel: 'Ga naar de dijk bij hoeve Zeldenrust',
    goal: reis('de dijk bij hoeve Zeldenrust', DIJK, 200, 'h4x-dijk'), scene: true, lead: ['T', 'Oom Hindrik wil ons de dijk laten zien. Het wordt avond, dus het licht is mooi.'],
    plan: ['Ga met Oom Hindrik naar de dijk.', 'Oom Hindrik toont het Wad en zegt Doar achter is niks meer; de koeienbel komt in beeld.', null, 'De dijk is het einde van het erf en het begin van het Wad.'], anker: null },
  { id: 'h4x-dorpen', slot: 'h4Eind', ch: 4, area: 'hogeland', part: 'romp', titel: 'Warffum en Usquert', doel: 'Verken Warffum en Usquert: vier plekken',
    goal: verken('Warffum en Usquert', WARFFUM, 3000, 4), lead: ['A', 'Geesje en Aaltje zeggen dat je Warffum en Usquert pas kent als je langs de molen, de kerk en het station bent geweest. Zoek vier plekken.'], done: ['T', 'Vier plekken in twee dorpen. Hier kent iedereen elkaars fiets.'],
    plan: ['Verken Warffum en Usquert: vier plekken.', 'Een vrije verkenning van twee dorpen met kerk, molen en station.', null, 'Warffum en Usquert zijn kleiner dan ze lijken en vriendelijker dan ze doen.'], anker: null },
  { id: 'h4x-bel', slot: 'h4Eind', ch: 4, area: 'hogeland', part: 'romp', titel: 'De koeienbel', doel: 'Ga terug naar het erf van Zeldenrust',
    goal: reis('het erf van hoeve Zeldenrust', ERF, 250, 'h4x-bel'), scene: true, lead: ['A', 'Oom Hindrik wil ons nog iets geven voor we teruggaan. Kom naar het erf.'],
    plan: ['Ga terug naar het erf voor het afscheid.', 'Het afscheid van de hoeve: Oom Hindrik geeft de koeienbel van zijn moeder aan Tammo.', null, 'De koeienbel van Oom Hindrik gaat mee naar de stad.'], anker: null },
];

const DB_IDS = ENTRIES.map((e) => e.id);
const DB_SCENES = ENTRIES.filter((e) => e.scene).map((e) => e.id);

// De stappen zoals storyarc_nieuw.js ze wil, per invoegpunt (slot): A is de maker van een activiteit.
export function diepteBeginSteps(A, OUD_VOOR) {
  const slots = {};
  for (const e of ENTRIES) {
    const h4 = e.ch === 4;
    // H1 (zoals h1-vismarkt): moot zodra iets verderop al gedaan is; H2 (zoals h2-bon en h2-scooters): vanaf N4; H4: zoals h4y (mootAfter M10, mootNot OUD_VOOR)
    const base = h4 ? { built: true, added: true, mootAfter: 'M10', mootNot: OUD_VOOR } : e.ch === 1 ? { built: true, added: true } : { built: true, added: true, mootAfter: e.slot === 'h2Na' ? 'M03' : 'N4' };
    const extra = e.scene ? { scenes: [e.id] } : {};
    (slots[e.slot] = slots[e.slot] || []).push(A(e.id, e.part, e.titel, e.goal, { ...base, ...extra, lead: e.lead, ...(e.done ? { done: e.done } : {}) }));
  }
  return slots;
}

// Het doel in de balk (stepdoel.js): hoogstens 44 tekens, werkwoordelijk.
export const DB_DOEL = Object.fromEntries(ENTRIES.map((e) => [e.id, e.doel]));

// Het plan (storysteps.js): per stap hoofdstuk, gebied, doel, functie, figuur, kennis.
export function diepteBeginPlan(s, ...ids) {
  return ids.map((id) => { const e = ENTRIES.find((x) => x.id === id); return s(e.id, e.ch, e.area, ...e.plan, {}); });
}

// Migratieankers (storylegacy.js): de H1- en H2-stappen zouden in de oude volgorde vlak achter dit anker hebben gestaan.
export const DB_ANCHOR = Object.fromEntries(ENTRIES.filter((e) => e.anker).map((e) => [e.id, e.anker]));

// Het tempo van de romantiek tussen Tammo en Tessa (29-11): elk moment dat meer is dan vriendschap staat hier als data met
// de vroegste stap waarop het mag (`vanafStap`), zodat een kus, een knuffel als liefde of een hand vasthouden nooit eerder
// kan komen dan het verhaal wil. Bron: docs/verhaal/bijbel-28-11/01-verhaal-en-personages.md §5 (de relatieboog) en
// docs/verhaal/nieuw/00-OVERZICHT.md (kus-timing; besluit eigenaar 29-11: M16 is een BIJNA, geen kus; de breuk M20; de knuffel M22; de eerste echte kus pas na het slot, een stel pas na het slot). Canon eigenaar 11-12: ze worden een stel in F5 (de stille scène bij de wagen, een korte kus); de vrije kus opent daar.
//
// Zuiver: data en regels, geen opslag en geen wereld. De voortgang is die van de speler zelf (`passed(stapId)`); een gast en
// een gastheer, Tammo en Tessa volgen dezelfde regel op hun eigen stand (Samen spelen: de voortgang is per speler, #429).
// Wat de speler vrij kan doen (de toets K) leest `kissOrHighFive`; de scènes staan in de tabel en worden door
// scripts/romance_pace_test.mjs tegen de echte stappenlijst gehouden.

// soort: 'kus' | 'knuffel' | 'hand' | 'flirt' | 'blik' | 'signaal' | 'bijna' | 'vriendschap'.
// bron: 'vrij' (de speler kan het zelf uitlokken; open zodra `vanafStap` DOOR is) of 'scene' (het speelt in de stap `stap`; die
// stap mag niet voor `vanafStap` staan). romantisch: false = vriendschappelijk, altijd toegestaan.
// toon: wat het is en waarom het mag; `blijft`: de gesproken tekst zegt het zelf (niet te wijzigen zonder nieuwe opname).
export const ROMANCE_MOMENTS = [
  // --- vrije wereld ---
  { id: 'kus-vrij', soort: 'kus', bron: 'vrij', romantisch: true, vanafStap: 'F5', vervanger: 'hoge-vijf', toon: 'De kustoets bij de metgezel: een kusje (+25 gezondheid). Opent als ze een stel zijn (de stille scène, canon eigenaar 11-12); "Straks" (M26.7) wacht tot dan. Besluit eigenaar 29-11: de botsauto (M16) is een bijna.' },
  { id: 'hoge-vijf', soort: 'vriendschap', bron: 'vrij', romantisch: false, vanafStap: 'M00', toon: 'De kustoets voor de stille scène: een hoge vijf met de metgezel (+10 gezondheid); een ster in plaats van een hart.' },
  { id: 'aaien', soort: 'vriendschap', bron: 'vrij', romantisch: false, vanafStap: 'M00', toon: 'Een kat of hond aaien (aaien.js): geen romantiek.' },
  { id: 'emotes-samen', soort: 'vriendschap', bron: 'vrij', romantisch: false, vanafStap: 'M00', toon: 'Snelle zinnen en emotes (multiplayerphrases.js, ADR 0047): zwaaien, duim, lachen, klappen, schouders ophalen, buigen; er is geen kus-, knuffel- of hartemote.' },

  // --- scènes vóór de kus: vriendelijk of een signaal van anderen ---
  { id: 'koe-hand', soort: 'vriendschap', bron: 'scene', stap: 'N5', romantisch: false, vanafStap: 'M00', toon: 'Tessa leidt Tammo\'s hand langs de neus van een koe: vriendschappelijk, een leermoment.' },
  { id: 'plantsoen-dichterbij', soort: 'signaal', bron: 'scene', stap: 'h3-plantsoen', romantisch: false, vanafStap: 'M00', blijft: true, toon: 'Op de deken schuift Tessa een stukje op en mevrouw Wiersma meet 21 naar 17 centimeter: een grap over afstand, zonder aanraking of beweging in beeld.' },
  { id: 'twee-stoelen', soort: 'signaal', bron: 'scene', stap: 'h4-aaltje', romantisch: false, vanafStap: 'M00', blijft: true, toon: 'Tante Aaltje zet twee stoelen naast elkaar (bijbel §5.2): een opmerking van een bijfiguur.' },
  { id: 'voor-de-grip', soort: 'hand', bron: 'scene', stap: 'M06', romantisch: false, vanafStap: 'M00', blijft: true, toon: '"Geef me je hand. Het is donker daarbinnen." / "Voor de grip": praktisch en een grap, ze lopen naast elkaar zonder hand in beeld (aanrakingsmotief uit het overzicht).' },
  { id: 'vogelhut-sterren', soort: 'signaal', bron: 'scene', stap: 'h9-vogelhut', romantisch: false, vanafStap: 'M00', blijft: true, toon: 'Naast elkaar op de bank, "Ik blijf nog even" / "Dan blijf ik ook": stil en tweezijdig, geen aanraking.' },
  { id: 'dijk-bijna', soort: 'bijna', bron: 'scene', stap: 'N9', romantisch: false, vanafStap: 'M00', blijft: true, toon: 'Nacht op de dijk (bijbel §5.3, bijna 2): hun hoofden dicht bij elkaar, een schaap onderbreekt; er gebeurt niets en niemand zegt er iets over.' },
  { id: 'lange-blik', soort: 'blik', bron: 'scene', stap: 'M11', romantisch: false, vanafStap: 'M00', blijft: true, toon: 'Op de zandplaat kijken ze elkaar te lang aan; haar telefoon trilt (M11.6).' },
  { id: 'eerste-flirt', soort: 'flirt', bron: 'scene', stap: 'M14', romantisch: true, vanafStap: 'M13', blijft: true, toon: 'De eerste voorzichtige flirt van Tammo: "Tammo. Je bent rood." (M14), niet eerder dan het eerste deel van H13.' },

  // --- de kus en wat erna komt ---
  { id: 'bijna-botsauto', soort: 'bijna', bron: 'scene', stap: 'M16', romantisch: true, vanafStap: 'M16', toon: 'Het bijna in de botsauto (M16.4, bijbel §5.3): hun gezichten een hand breed uit elkaar, geen kus; de kermisexploitant en een stoot tegen de rand maken er een "Au" van, daarna "Niks". Daarna doen ze alsof er niets was.' },
  { id: 'knuffel-verzoening', soort: 'knuffel', bron: 'scene', stap: 'M22', romantisch: true, vanafStap: 'M22', blijft: true, toon: 'De knuffel na de verontschuldiging in de schuur (M22.4), na de breuk van M20.' },
  { id: 'kus-roep', soort: 'bijna', bron: 'scene', stap: 'M26', romantisch: true, vanafStap: 'M16', blijft: true, toon: 'Een kind roept "Kus!" op de Markt en Tessa lacht het weg (M26.7).' },
  { id: 'hand-vasthouden-slot', soort: 'vriendschap', bron: 'scene', stap: 'h16-oudwoude', romantisch: false, vanafStap: 'M00', toon: 'Bij het graf van Beppe (na M06, canon eigenaar 11-12) pakt Tessa zijn hand en hij laat niet los: troost tussen vrienden, geen bekentenis.' },
  { id: 'kus-stel', soort: 'kus', bron: 'scene', stap: 'F5', romantisch: true, vanafStap: 'F5', toon: 'De stille scène bij de wagen bij zonsondergang (canon eigenaar 11-12): na de vijf woorden kust Tessa hem, kort; "Zijn we nu een stel?" "Een stel met een wagen."' },
  { id: 'dansen-nazomer', soort: 'hand', bron: 'scene', stap: 'M29', romantisch: true, vanafStap: 'F5', blijft: true, toon: 'Op het feest in Loppersum dansen ze en legt Tessa haar hoofd tegen zijn schouder (nazomer, na het slot).' },
];

const MOMENT_BY_ID = new Map(ROMANCE_MOMENTS.map((m) => [m.id, m]));
export const momentOf = (id) => MOMENT_BY_ID.get(id) || null;

// Wat de metgezel krijgt bij de toets K: een hoge vijf vóór de eerste echte kus (F5, ze worden een stel), een kusje erna.
export const HIGH_FIVE_HEAL = 10;
export const KISS_HEAL = 25;

// Is een vrij moment open voor deze speler? `passed(stapId)`: is die stap door (gespeeld, overgeslagen of door een
// loopbaan verstreken; dat bepaalt story.js zelf). Een vriendschappelijk moment is altijd open; een scène-moment heeft hier
// geen poort (het speelt in zijn eigen stap; de volgorde houdt de test).
export function momentOpen(id, passed) {
  const m = momentOf(id);
  if (!m) return false;
  if (!m.romantisch) return true;
  if (m.bron === 'scene') return true;
  return !!passed(m.vanafStap);
}

// De stap die de kus in de vrije wereld opent (story.js leest hem).
export const KISS_STEP_ID = MOMENT_BY_ID.get('kus-vrij').vanafStap;

// De toets K: 'kus' als de kus open is voor deze speler, anders de vriendschappelijke vervanger. Altijd een lief gebaar,
// nooit een foutmelding. Tammo en Tessa (en een gast) volgen dezelfde regel: er is geen rol in te vullen.
export function kissOrHighFive(kissUnlocked) {
  return kissUnlocked ? 'kus' : (momentOf('kus-vrij').vervanger);
}
export const gestureHeal = (gesture) => (gesture === 'kus' ? KISS_HEAL : HIGH_FIVE_HEAL);
export const gestureMessage = (gesture, name, heal = gestureHeal(gesture)) => (gesture === 'kus'
  ? `Kusje voor ${name}! (+${heal} gezondheid)`
  : `Hoge vijf met ${name}! (+${heal} gezondheid)`);

// Kwaliteitsronde 0.70 (F3c, #1485): tijdens het sluipen (een heist zoals het containerlabyrint van M13, een stap met
// bewakers en camera's of het zoeklicht van de kustwacht) staat de K-prompt van de metgezel niet in beeld. De metgezel
// loopt vlak achter je; zonder deze regel kwam "Hoge vijf" elke paar tellen terug, midden in de stilte van de sluiproute.
export function gestureQuiet(def, stage) {
  if (!def && !stage) return false;
  if (def && def.heist) return true;
  return !!(stage && (stage.watch || stage.light || stage.sneak));
}

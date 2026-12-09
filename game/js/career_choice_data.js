// Loopbaan-keuzemomenten: de koppeltabel die stap-IDs naar loopbanen en keuzemomenten wijst (#1393, 29-11).
//
// Dit bestand is GENERIEK: het definieert alleen de koppeling tussen verhaalstappen en loopbaan-keuzemomenten,
// zonder de stappen zelf aan te raken. Andere agents (u40-loopbanen, u40-kennismaking, u40-h4h11h12) voegen
// gelijktijdig stappen toe; dit bestand blijft klein en gescheiden van hun werk.
//
// Elk loopbaan-keuzemoment heeft:
//   loopbaan: id van het vak (loopbaan.js VAKKEN)
//   moment: 'intro' (na introductie), 'rang' (na rang-mijlpaal), of 'hoofdstuk' (einde hoofdstuk)
//   stap: de verhaalstap-id waar het moment na volgt (storyarc.js)
//   rang: (optioneel) bij 'rang'-moment, de nieuwe rang (1-6)
//   volgendeStappen: de stappen van de echte keten (career_chains_data.js chainSteps van chainOfVak(loopbaan)): wat "Dieper" start
//   duurMin/duurTyp/duurMax: speelduur van die keten in minuten (minimum/typisch/maximum), uit het speelduurmodel
//     (scripts/lib/playtime_live.mjs); scripts/career_chains_test.mjs rekent ze na en faalt als de keten groeit of krimpt.
//
// Kwaliteitsronde 0.70 (S6): dit was een VOORBEELDSET met 14 verzonnen vervolgstappen (h4-taxi-dienst, h6-seizoen, h15-snackwagen, ...)
// en verzonnen tijden. Nu volgt elke kaart de keten die "Dieper" echt start (story.js: startChainFor(chainOfVak(loopbaan))).
// De stap en de loopbaan van elk moment bleven gelijk: de sleutel (momentKey) staat in saves ("later beslissen").
//
// Pure data, geen DOM, geen wereld, geen opslag. career_choice.js gebruikt deze tabel.

import { chainSteps, chainOfVak } from './career_chains_data.js';

export const CAREER_CHOICE_VERSION = 1;

// De duur van elke keten in minuten [min, typ, max], uit het speelduurmodel (afgerond op 5). career_chains_test rekent ze na.
export const CHAIN_DURATION = Object.freeze({
  boer: [75, 180, 420],
  horeca: [30, 65, 145],
  vervoer: [105, 250, 575],
  water: [90, 195, 440],
  lucht: [60, 120, 265],
});

// Een moment met de echte keten van zijn loopbaan. Een loopbaan zonder eigen keten (klussen, hengelen: hun keten 'overig' of
// 'bezig' gaat over iets anders) belooft geen vervolg.
function met(m, { geenKeten = false } = {}) {
  const keten = chainOfVak(m.loopbaan);
  const dur = !geenKeten && CHAIN_DURATION[keten];
  return Object.freeze({ ...m, volgendeStappen: dur ? chainSteps(keten) : [], duurMin: dur ? dur[0] : 0, duurTyp: dur ? dur[1] : 0, duurMax: dur ? dur[2] : 0 });
}

// De loopbaan-keuzemomenten, in chronologische volgorde van het verhaal.
export const CAREER_CHOICE_MOMENTS = [
  met({ loopbaan: 'klus', moment: 'intro', stap: 'M02' }, { geenKeten: true }),   // klussen is geen hoofdloopbaan met diepgang
  met({ loopbaan: 'taxi', moment: 'intro', stap: 'M06' }),                        // keten vervoer
  met({ loopbaan: 'trein', moment: 'intro', stap: 'T1' }),                        // keten vervoer
  met({ loopbaan: 'bus', moment: 'intro', stap: 'T2' }),                          // keten vervoer
  met({ loopbaan: 'hengelen', moment: 'intro', stap: 'T2' }, { geenKeten: true }), // sportloopbaan, geen hoofdverhaal
  met({ loopbaan: 'landbouw', moment: 'intro', stap: 'M10' }),                    // keten boer
  met({ loopbaan: 'landbouw', moment: 'rang', stap: 'A1', rang: 2 }),             // na de bietenoogst
  met({ loopbaan: 'water', moment: 'intro', stap: 'M11' }),
  met({ loopbaan: 'lucht', moment: 'intro', stap: 'M12' }),
  met({ loopbaan: 'vracht', moment: 'intro', stap: 'M07' }),                      // keten vervoer
  met({ loopbaan: 'horeca', moment: 'intro', stap: 'M09' }),
];

// Hulpfuncties om de koppeltabel te doorzoeken
export function getMomentsForStep(stapId) {
  return CAREER_CHOICE_MOMENTS.filter((m) => m.stap === stapId);
}

export function getMomentsForCareer(loopbaanId) {
  return CAREER_CHOICE_MOMENTS.filter((m) => m.loopbaan === loopbaanId);
}

export function getMoment(loopbaanId, momentType, stapId = null) {
  return CAREER_CHOICE_MOMENTS.find(
    (m) => m.loopbaan === loopbaanId && m.moment === momentType && (stapId === null || m.stap === stapId)
  );
}

// Geeft alle loopbanen die in dit moment worden geïntroduceerd
function getCareersIntroducedAtStep(stapId) {
  return CAREER_CHOICE_MOMENTS.filter((m) => m.stap === stapId && m.moment === 'intro').map((m) => m.loopbaan);
}

// Controle: elke loopbaan moet minstens één intro-moment hebben
export function validateCareerMoments() {
  const errors = [];
  const careersWithIntro = new Set();

  for (const m of CAREER_CHOICE_MOMENTS) {
    if (!m.loopbaan || !m.moment || !m.stap) {
      errors.push(`Onvolledig moment: ${JSON.stringify(m)}`);
    }
    if (m.moment === 'intro') {
      if (careersWithIntro.has(m.loopbaan)) {
        errors.push(`Dubbele intro voor loopbaan ${m.loopbaan}`);
      }
      careersWithIntro.add(m.loopbaan);
    }
    if (m.moment === 'rang' && (typeof m.rang !== 'number' || m.rang < 1 || m.rang > 6)) {
      errors.push(`Rang-moment voor ${m.loopbaan} heeft geen geldige rang: ${m.rang}`);
    }
    if (typeof m.duurMin !== 'number' || typeof m.duurTyp !== 'number' || typeof m.duurMax !== 'number') {
      errors.push(`Moment ${m.loopbaan}/${m.moment} mist duurtijden`);
    }
    if (m.duurMin > m.duurTyp || m.duurTyp > m.duurMax) {
      errors.push(`Moment ${m.loopbaan}/${m.moment} heeft ongeldige duurtijden: min=${m.duurMin}, typ=${m.duurTyp}, max=${m.duurMax}`);
    }
  }

  return errors;
}

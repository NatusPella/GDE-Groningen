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
//   volgendeStappen: array van stap-ids in de dieper-in-keten (optioneel voor deze loopbaan)
//   duurMin/duurTyp/duurMax: speelduur in minuten (minimum/typisch/maximum)
//
// Pure data, geen DOM, geen wereld, geen opslag. career_choice.js gebruikt deze tabel.

export const CAREER_CHOICE_VERSION = 1;

// De loopbaan-keuzemomenten, in chronologische volgorde van het verhaal.
// Let op: dit is een VOORBEELDSET gebaseerd op de huidige storyarc_nieuw.js.
// De precieze koppeling met u40-stappen wordt bepaald door de andere agents die parallel werken.
export const CAREER_CHOICE_MOMENTS = [
  // KLUSSEN (M02, eerste loopbaan)
  {
    loopbaan: 'klus',
    moment: 'intro',
    stap: 'M02',
    volgendeStappen: [],  // klussen is geen hoofdloopbaan met diepgang
    duurMin: 0,
    duurTyp: 0,
    duurMax: 0,
  },

  // TAXI (M06)
  {
    loopbaan: 'taxi',
    moment: 'intro',
    stap: 'M06',
    volgendeStappen: ['h4-taxi-dienst'],  // voorbeeldstap, nog niet gebouwd
    duurMin: 15,
    duurTyp: 45,
    duurMax: 90,
  },

  // TREIN (T1, het eerste Noorden)
  {
    loopbaan: 'trein',
    moment: 'intro',
    stap: 'T1',
    volgendeStappen: ['h4-trein-dienst'],  // voorbeeldstap
    duurMin: 15,
    duurTyp: 40,
    duurMax: 80,
  },

  // BUS en HENGELEN (T2, naar Zoutkamp)
  {
    loopbaan: 'bus',
    moment: 'intro',
    stap: 'T2',
    volgendeStappen: ['h6-bus-dienst', 'h7-bus-dienst'],  // voorbeeldstappen
    duurMin: 20,
    duurTyp: 50,
    duurMax: 100,
  },
  {
    loopbaan: 'hengelen',
    moment: 'intro',
    stap: 'T2',
    volgendeStappen: [],  // hengelen is sportloopbaan, geen hoofdverhaal
    duurMin: 0,
    duurTyp: 0,
    duurMax: 0,
  },

  // LANDBOUW (M10, de wierde)
  {
    loopbaan: 'landbouw',
    moment: 'intro',
    stap: 'M10',
    volgendeStappen: ['h5-oogst', 'h6-seizoen', 'h7-vee'],  // voorbeeldstappen
    duurMin: 60,
    duurTyp: 180,
    duurMax: 360,
  },

  // LANDBOUW rang 2 (na eerste oogsten)
  {
    loopbaan: 'landbouw',
    moment: 'rang',
    stap: 'A1',  // na de bietenoogst
    rang: 2,
    volgendeStappen: ['h6-trekker'],  // voorbeeldstap
    duurMin: 30,
    duurTyp: 90,
    duurMax: 180,
  },

  // WATER (M11, de boot)
  {
    loopbaan: 'water',
    moment: 'intro',
    stap: 'M11',
    volgendeStappen: ['h8-rondvaart', 'h8-vracht'],  // voorbeeldstappen
    duurMin: 30,
    duurTyp: 90,
    duurMax: 180,
  },

  // LUCHT (M12)
  {
    loopbaan: 'lucht',
    moment: 'intro',
    stap: 'M12',
    volgendeStappen: ['h9-helivlucht'],  // voorbeeldstap
    duurMin: 20,
    duurTyp: 60,
    duurMax: 120,
  },

  // VRACHT (M07)
  {
    loopbaan: 'vracht',
    moment: 'intro',
    stap: 'M07',
    volgendeStappen: ['h10-vracht-dienst'],  // voorbeeldstap
    duurMin: 15,
    duurTyp: 45,
    duurMax: 90,
  },

  // HORECA (M09, Geesje's eieren)
  {
    loopbaan: 'horeca',
    moment: 'intro',
    stap: 'M09',
    volgendeStappen: ['h11-cafe', 'h15-snackwagen'],  // voorbeeldstappen
    duurMin: 30,
    duurTyp: 90,
    duurMax: 180,
  },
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
export function getCareersIntroducedAtStep(stapId) {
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

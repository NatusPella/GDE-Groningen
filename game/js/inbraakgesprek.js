// Inbreken (#1401): de geweldloze uitweg. Een bewoner die je zag en de telefoon pakt (fase 'belt'), kun je ook aanspreken in plaats van neer te
// slaan: je praat je eruit en betaalt leges (een geldboete, met een formulier in drievoud). Satire op bureaucratie en gêne: geen geweld, geen ster,
// wel een deuk in je naam. Pure regels, getest in scripts/inbraakgesprek_test.mjs; de glue staat in inbraak.js.
//
// Samen spelen: het gesprek is per speler. De boete gaat van het eigen geld van wie praat (#429), de reputatie is de eigen reputatie van die speler
// en de bewoner in het eigen spel wordt gesust; een andere speler in dezelfde woning heeft zijn eigen bewoner en zijn eigen gezocht-niveau.
import { hash01 } from './inbraakregels.js';

export const GESPREK_TOETS = 'g';
export const BOETE_BASIS = [30, 60];   // euro: vaste leges uit het pandzaad (30 tot 60)
export const BOETE_BUITDEEL = 0.5;     // de helft van wat je al meenam komt erbij
export const REPUTATIE_GESPREK = -1;   // gênant, maar je blijft vrij: een kleine deuk in je naam

// Mag er nu gepraat worden: alleen als de bewoner je zag en bijna belt. Slapend, weg, neer of al gebeld: niets te praten.
export const kanPraten = (b) => !!b && (b.fase === 'belt' || (b.fase === 'wakker' && b.zietT > 0));

// De leges: een vast bedrag per woning plus de helft van de buit die je al in je zak had (afgerond op hele euro's, nooit negatief).
export function boeteVan(seed, genomenWaarde = 0) {
  const basis = Math.round(BOETE_BASIS[0] + hash01(seed, 900) * (BOETE_BASIS[1] - BOETE_BASIS[0]));
  return basis + Math.round(Math.max(0, Number(genomenWaarde) || 0) * BOETE_BUITDEEL);
}

// Ongemakkelijke bewoners (golf10): niet iedereen is dezelfde. Het type volgt het pandzaad (dus voor elke speler gelijk: het is wereld, het gesprek zelf
// blijft per speler). gewoon: de leges van altijd. schuchter: durft je nauwelijks aan te kijken, vraagt zelf excuses en rekent weinig. buurtapp: beheert
// de buurtapp van de straat, wil een melding schrijven en rekent meer, met een grotere deuk in je naam.
export const TYPES = ['gewoon', 'schuchter', 'buurtapp'];
export const TYPE_KANS = { schuchter: 0.2, buurtapp: 0.15 };
export const TYPE_BOETE = { gewoon: 1, schuchter: 0.6, buurtapp: 1.5 };
export const TYPE_REP = { gewoon: REPUTATIE_GESPREK, schuchter: 0, buurtapp: -2 };
export const BOETE_MIN = 20;
export function typeVan(seed) {
  const r = hash01(seed, 920);
  return r < TYPE_KANS.schuchter ? 'schuchter' : r < TYPE_KANS.schuchter + TYPE_KANS.buurtapp ? 'buurtapp' : 'gewoon';
}
// De leges voor deze bewoner (boeteVan, naar zijn type); nooit onder BOETE_MIN.
export const boeteVoor = (seed, genomenWaarde = 0) => Math.max(BOETE_MIN, Math.round(boeteVan(seed, genomenWaarde) * TYPE_BOETE[typeVan(seed)]));

// De regels voor in beeld. Verzonnen formulieren en loketten, geen echte instanties of merken.
export const GESPREK_TEKST = {
  aanbod: (boete) => `G: praat je eruit (leges €${boete})`,
  tekort: (boete, geld) => `Leges €${boete}, je hebt €${Math.max(0, Math.floor(geld))}: de bewoner pakt liever de telefoon.`,
  uit: [
    (boete) => `"Eén formulier, in drievoud." Je tekent, je betaalt €${boete} leges en de bewoner legt de telefoon neer.`,
    (boete) => `"Dit is een misverstand." "Dat wordt €${boete} aan administratiekosten." De bewoner stempelt het en gaat weer zitten.`,
    (boete) => `Je legt het uit in te veel woorden. €${boete} leges later knikt de bewoner. Het gesprek duurt langer dan de inbraak.`,
    (boete) => `"Heeft u een afspraak?" Nee. €${boete} later heb je er wel een voor volgende week en is de politie niet nodig.`,
    (boete) => `De bewoner vraagt of je het contactformulier hebt gelezen. €${boete} voor het ongemak, en hij belt niemand.`,
  ],
  afspraak: 'De bewoner kijkt je streng aan. De afspraak was dat je vertrok.',
};

// Eén van de gênante afloopregels, vast per woning en boete (zelfde woning geeft dezelfde regel). De schuchtere en de buurtapp-beheerder hebben eigen regels.
export const TYPE_UIT = {
  schuchter: [
    (boete) => `"Sorry, sorry, ik wil geen gedoe." Hij durft €${boete} nauwelijks aan te nemen. Jullie bedanken elkaar drie keer.`,
    (boete) => `Hij kijkt naar zijn sokken, fluistert iets over een formulier en vraagt €${boete}. Excuses van allebei, en de telefoon gaat weg.`,
  ],
  buurtapp: [
    (boete) => `"Dit meld ik in de buurtapp." €${boete} leges later typt hij toch een berichtje: "Verdacht persoon, maar wel beleefd".`,
    (boete) => `Hij maakt eerst een schermafbeelding. €${boete} leges, een duimpje van de straat en een melding met jouw naam erin.`,
  ],
};
export const uitTekst = (seed, boete) => {
  const lijst = TYPE_UIT[typeVan(seed)] || GESPREK_TEKST.uit;
  return lijst[Math.floor(hash01(seed, 910) * lijst.length) % lijst.length](boete);
};

// Praat je eruit: de bewoner wordt gesust (fase 'gesust') en belt niet meer. Zonder genoeg geld lukt het niet. Geeft { ok, kosten, tekst }.
export function praatJeEruit(b, geld, seed, genomenWaarde = 0) {
  const boete = boeteVoor(seed, genomenWaarde);
  if (!kanPraten(b)) return { ok: false, kosten: 0, tekst: '' };
  if ((Number(geld) || 0) < boete) return { ok: false, kosten: 0, tekst: GESPREK_TEKST.tekort(boete, geld) };
  b.fase = 'gesust'; b.belT = 0; b.zietT = 0; b.alert = 0;
  return { ok: true, kosten: boete, tekst: uitTekst(seed, boete), rep: TYPE_REP[typeVan(seed)] };
}

// Na het gesprek is de buit klaar: de afspraak was dat je vertrok.
export const afgesproken = (b) => !!b && b.fase === 'gesust';

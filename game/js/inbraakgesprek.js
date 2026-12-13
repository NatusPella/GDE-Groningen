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

// Eén van de gênante afloopregels, vast per woning en boete (zelfde woning geeft dezelfde regel).
export const uitTekst = (seed, boete) => GESPREK_TEKST.uit[Math.floor(hash01(seed, 910) * GESPREK_TEKST.uit.length) % GESPREK_TEKST.uit.length](boete);

// Praat je eruit: de bewoner wordt gesust (fase 'gesust') en belt niet meer. Zonder genoeg geld lukt het niet. Geeft { ok, kosten, tekst }.
export function praatJeEruit(b, geld, seed, genomenWaarde = 0) {
  const boete = boeteVan(seed, genomenWaarde);
  if (!kanPraten(b)) return { ok: false, kosten: 0, tekst: '' };
  if ((Number(geld) || 0) < boete) return { ok: false, kosten: 0, tekst: GESPREK_TEKST.tekort(boete, geld) };
  b.fase = 'gesust'; b.belT = 0; b.zietT = 0; b.alert = 0;
  return { ok: true, kosten: boete, tekst: uitTekst(seed, boete) };
}

// Na het gesprek is de buit klaar: de afspraak was dat je vertrok.
export const afgesproken = (b) => !!b && b.fase === 'gesust';

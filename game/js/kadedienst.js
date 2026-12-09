// De kadedienst (kwaliteitsronde 0.70, S11, #1478): de dienst langs drie kades uit activities.js (VAARDIENST), los en puur, zodat
// scripts/kadedienst_test.mjs de regels zonder DOM of wereld draait.
//
// Besluit van de coördinator: E is altijd in- en uitstappen. De dienst startte vroeger met E in elke boot binnen 200 m van een
// jachthaven, dus wie naast zijn eigen speedboot E drukte, stapte in én startte de dienst, en de eerste E in de boot stapte niet uit
// maar startte hem. Nu start hij alleen in een rondvaartboot (die uit de winkel of een gejatte uit de stad), met een eigen toets.
// Eigen naam: "Kadedienst", zodat hij niet botst met de bijbaan Rondvaartgids (sidejob_rondvaart.js).

export const KADEDIENST_NAAM = 'Kadedienst';
export const KADEDIENST_TOETS = 'g'; // dezelfde toets als "dienst overnemen" in de bus (busboard3d.js)
// euro per dienst naar medaille (0 geen, 1 brons, 2 zilver, 3 goud): €100-150 per dienst (OVERZICHT 3.2 S11, taak 2)
export const KADEDIENST_LOON = [0, 100, 125, 150];
export const KADEDIENST_XP = [2, 12, 16, 22]; // loopbaanpunten in het vak 'water'

// Een rondvaartboot: het model 'rondvaart' (boattypes.js), uit de winkel (shopdata.js rondvaartboot) of een die in de stad ligt.
export function isRondvaartboot(v) {
  return !!(v && v.isBoat && v.model && v.model.kind === 'rondvaart');
}

// Wat de dienst uitbetaalt bij deze uitslag: niets bij een afgebroken of mislukte dienst of zonder medaille, en één keer per dienst.
export function kadedienstLoon(u, run = null) {
  const niets = { geld: 0, xp: 0, n: 0 };
  if (run && run.betaald) return niets;
  if (!u || !u.klaar || u.afgebroken || u.mislukt) return niets;
  const m = Math.max(0, Math.min(3, Math.round(Number(u.medaille) || 0)));
  if (run) run.betaald = true;
  if (!m) return { geld: 0, xp: KADEDIENST_XP[0], n: 1 };
  return { geld: KADEDIENST_LOON[m], xp: KADEDIENST_XP[m], n: 1 };
}

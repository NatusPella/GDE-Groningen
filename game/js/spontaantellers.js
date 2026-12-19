// Spontane tellers buiten een activiteit (#1671, bevinding 6): kleine dingen die je gewoon doet tellen mee, en bij een ronde stand zegt het spel er iets over. Geen
// beloning, geen geld, geen missie: alleen de grap bij een mijlpaal ("het 25e kusje"). Pure regel zonder DOM of klok (scripts/spontaantellers_test.mjs); achievementtracker.js
// geeft hem elke stand van de levenslange statistiek (achievements.js recordStat) en toont de melding.
//  - alleen de sleutels hieronder (spontaan gedrag: kusjes, bijna-botsingen, slapen, boodschappen, winkels, sloop, gestolen auto's, hengelen);
//  - de stand telt elk apart; mijlpalen op 10, 25, 50, 100 en daarna elke 100; per mijlpaal eenmalig (de stand loopt alleen omhoog en elke drempel wordt één keer gemeld);
//  - de zin hoort bij de sleutel en is Nederlands, zonder echte personen of merken.
// Samen spelen: de statistiek is per speler (zijn eigen save, #429); elke speler hoort zijn eigen mijlpalen, niets in de snapshot, geen hostrecht.
const MIJLPALEN = Object.freeze([10, 25, 50, 100]);
const ZINNEN = {
  kisses: (n) => `${n} kusjes. De Grunneger gemeenschap is gerustgesteld, de stalker ook.`,
  nearMiss: (n) => `${n} keer op het nippertje. Je engelbewaarder vraagt om een tweede contract.`,
  slept: (n) => `${n} keer geslapen. Wie slaapt, zondigt niet, wie vaak slaapt wel een beetje.`,
  purchases: (n) => `${n} aankopen. Je portemonnee wil even praten.`,
  wrecks: (n) => `${n} wrakken. Het verzekeringskantoor stuurt een bloemetje, midden in de zomer.`,
  stolen: (n) => `${n} auto's geleend zonder te vragen. De buurt telt mee.`,
  visVangsten: (n) => `${n} vissen gevangen. De eenden kijken jaloers.`,
  wandelingen: (n) => `${n} wandelingen. Je schoenen hebben een eigen mening.`,
};
export const SPONTAAN_SLEUTELS = Object.freeze(Object.keys(ZINNEN));

// De drempel die bij dit totaal hoort (10, 25, 50, 100, 200, ...), of 0.
export function drempelBij(totaal) {
  const n = Math.floor(Number(totaal));
  if (!Number.isFinite(n) || n < 10) return 0;
  if (n >= 100) return n % 100 === 0 ? n : 0;
  return MIJLPALEN.includes(n) ? n : 0;
}

// sleutel: de statistieksleutel; totaal: de stand na deze stap; stap: hoeveel erbij kwam. Geeft de zin of '' (een sprong over een drempel heen telt ook).
export function spontaanMelding(sleutel, totaal, stap = 1) {
  const f = ZINNEN[sleutel];
  const t = Math.floor(Number(totaal)), s = Math.max(1, Math.floor(Number(stap)) || 1);
  if (!f || !Number.isFinite(t)) return '';
  for (let n = t; n > t - s && n >= 10; n--) { const d = drempelBij(n); if (d) return f(d); }
  return '';
}

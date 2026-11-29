// Streefwaarden van het speelduurmodel (eigenaar, 29-11): alles samen 40 uur typisch (het criterium: rood onder 40) en de hoofdlijn alleen minstens 30 uur typisch
// (een streefwaarde in het rapport: groen vanaf 30, geel vanaf 80 procent daarvan, anders rood; geen exitcode). Puur.
export const TOTAAL_STREEF_UUR = 40;
export const HOOFDLIJN_STREEF_UUR = 30;
export const GEEL_VANAF = 0.8;                       // geel vanaf 80 procent van de streefwaarde
export const CHAPTER_STREEF_UUR = HOOFDLIJN_STREEF_UUR / 16;

// 'GROEN' vanaf de streefwaarde, 'GEEL' vanaf 80 procent ervan, daaronder 'ROOD'
export function trafficLight(uren, streef, geelVanaf = GEEL_VANAF) {
  if (!(uren >= 0)) return 'ROOD';
  if (uren >= streef) return 'GROEN';
  return uren >= streef * geelVanaf ? 'GEEL' : 'ROOD';
}

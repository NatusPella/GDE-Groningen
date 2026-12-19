// Gegenereerd door node scripts/roadsigns_font.mjs uit game/fonts/BarlowCondensed-SemiBold.ttf (SIL OFL 1.1, game/fonts/LICENSE.md).
// De voorloopbreedte van elk teken (32 t/m 255) in eenheden van de em (1000): de pure laag meet er een bordtekst mee.
export const SIGN_FONT_FAMILY = 'Barlow Condensed';
export const SIGN_FONT_WEIGHT = 600;
const UPM = 1000, LO = 32;
const ADV = [200,269,306,606,434,772,581,152,279,279,361,439,199,325,211,386,450,274,425,426,459,428,429,392,434,423,252,218,439,439,439,413,759,456,462,457,472,435,415,462,477,224,443,477,415,538,507,467,457,455,461,434,452,478,471,665,460,456,406,330,386,330,413,405,206,434,437,422,437,426,291,431,439,215,211,433,199,665,439,432,441,441,313,398,282,438,415,592,417,403,368,319,171,319,480,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,200,269,422,512,547,528,171,419,346,807,286,463,439,325,435,391,359,439,258,275,206,443,498,215,140,153,290,463,697,682,771,413,456,456,456,456,456,456,735,457,435,435,435,435,224,224,224,224,507,507,467,467,467,467,467,389,597,478,478,478,478,456,457,450,433,433,433,433,433,433,674,422,426,426,426,426,182,182,182,182,443,439,432,432,432,432,432,439,462,439,439,439,439,403,433,403];
// de breedte van een tekst in de eenheden van de lettergrootte size
export function signTextWidth(text, size) {
  let w = 0;
  for (const ch of String(text)) { const c = ch.charCodeAt(0) - LO; w += (c >= 0 && c < ADV.length && ADV[c]) || ADV[48 - LO]; }
  return w * size / UPM;
}

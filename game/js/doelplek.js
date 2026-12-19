// #1682 (vervolg van #1620): het doel van een bijbaanstap als handeling mét plaatsnaam. "Rij drie melkritten" zegt niet waar je begint;
// "Rij drie melkritten in Warffum" wel. Puur: de plaats komt van de aanroeper (regions.js placeNameAt), geen DOM, geen wereld, geen klok.
// Samen spelen: alleen weergave van het doel van de eigen verhaalstap, niets wordt opgeslagen of verstuurd (scripts/doelplek_test.mjs).
export const MAX_DOEL_PLEK = 60;

const heeftPlek = (doel, plek) => doel.toLowerCase().includes(plek.toLowerCase());

// doel: de korte zin uit stepdoel.js; plek: een dorps- of stadsnaam of ''. Geeft de zin met "in <plek>", of de zin ongewijzigd als
// de plek ontbreekt, er al in staat, het doel al een plek noemt ("Ga naar ...", "bij ...") of de zin er te lang van wordt.
export function doelMetPlek(doel, plek, max = MAX_DOEL_PLEK) {
  const d = String(doel || '').trim().replace(/[.!]$/, ''), p = String(plek || '').trim();
  if (!d || !p || heeftPlek(d, p)) return String(doel || '');
  if (/^(ga naar|praat met|luister naar|neem|haal|zoek)\b/i.test(d) || /\b(bij|in|naar|op|aan|voor)\s+(de|het|een|[A-Z])/.test(d.slice(1))) return String(doel || '');
  const zin = `${d} in ${p}`;
  return zin.length <= max ? zin : String(doel || '');
}

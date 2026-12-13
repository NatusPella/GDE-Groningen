// #651: de spoorchunks bouwden drie per frame, ongeacht hoe duur één chunk was
// (3-8 ms, dus 10-25 ms per frame). Een tijdsbudget met dezelfde "minstens één
// per frame"-regel begrenst dat. Pure regel, zodat de policy los te testen is.
export const RAIL_CHUNK_BUDGET_MS = 3;

export function railChunkAllowed(startedAt, now, made, budget = RAIL_CHUNK_BUDGET_MS) {
  if (made <= 0) return true; // altijd minstens één, anders verhongert de ring
  return now - startedAt <= budget;
}

// golf3-p27: een chunk die langer dan RAIL_COOL_S buiten bereik was, geeft zijn geometrie vrij (railway3d.js disposeChunk); een
// nabije terugkeer (een bocht, een tunnel) bouwt hem niet steeds opnieuw. De lus over de chunks draait pas als de focus
// RAIL_SYNC_MOVE_M bewoog (of elke seconde, voor het afkoelen).
export const RAIL_COOL_S = 45;
export const RAIL_SYNC_MOVE_M = 6;
export function railChunkCooled(coldSince, now, coolS = RAIL_COOL_S) {
  return coldSince > 0 && now - coldSince >= coolS * 1000;
}

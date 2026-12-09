// Het woonwarenhuis van Grunn: een verzonnen naam zonder klankgelijkenis met een echt merk (constitution 2, besluit V6 van de
// kwaliteitsronde 0.70, #1483). De interne sleutels blijven `eikea` (winkelsoort, verhaaldoel, storyeikea.js); de naam die de
// speler ziet en de sleutel van het landmark zijn WOONWARENHUIS. Een wereld die vóór de hernoeming is gebouwd, draagt op het gebouw
// en in meta.landmarks nog de oude sleutel: isWoonwarenhuis kent beide, hernoemWoonwarenhuis zet de meta bij het laden goed.
export const WOONWARENHUIS = 'Bouwpakhuis';
const OUDE_SLEUTEL = 'EIKEA';
export const isWoonwarenhuis = (naam) => naam === WOONWARENHUIS || naam === OUDE_SLEUTEL;
export function hernoemWoonwarenhuis(meta) {
  for (const l of (meta && meta.landmarks) || []) if (l && l.name === OUDE_SLEUTEL) l.name = WOONWARENHUIS;
}

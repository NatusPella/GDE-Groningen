// Door rood rijden heeft gevolgen, ook als er geen agent kijkt (#1624, F049): het kruisende verkeer remt, toetert en iemand roept je na. Pure regel zonder DOM of
// THREE (scripts/roodgevolg_test.mjs); offences.js roept hem aan op het moment dat een rood licht wordt gepasseerd.
// Geen schade, geen ster, geen geld: een grap en een geluid (satire zonder leed). Hoe dichterbij en hoe harder, hoe meer toeters; een leeg kruispunt geeft alleen een mompel.
// Samen spelen: per speler (alleen de bestuurder hoort en ziet zijn eigen gevolg); het verkeer is van de wereld en toetert voor iedereen in de buurt via het gewone claxongeluid.
export const KRUIS_M = 28;       // m: kruisend verkeer binnen deze afstand reageert
export const KRUIS_MIN_MS = 2;   // m/s: een stilstaande auto toetert niet

const ZINNEN = [
  'Een fietser roept je na: "Rood is rood, hoor!"',
  'Iemand toetert lang en vol overtuiging. Je hoort het nog twee straten verder.',
  'Het kruisende verkeer remt. Een oud vrouwtje schudt haar paraplu.',
  'De stoep kijkt je na. Niemand klapt.',
];
const MOMPEL = 'Rood. Gelukkig was er niemand. Dit keer.';

// voertuigen: [{ x, y, speed, isPlayer }]; speler: { x, y, angle }. Geeft { claxon: [{x, y}], tekst } (claxon: hoogstens twee toeters, de dichtstbijzijnde kruisende auto's).
export function roodGevolg(voertuigen, speler, zaad = 0) {
  if (!speler || !Number.isFinite(speler.x)) return { claxon: [], tekst: '' };
  const ca = Math.cos(speler.angle || 0), sa = Math.sin(speler.angle || 0);
  const kandidaten = [];
  for (const v of voertuigen || []) {
    if (!v || v.isPlayer || !Number.isFinite(v.x) || Math.abs(v.speed || 0) < KRUIS_MIN_MS) continue;
    const dx = v.x - speler.x, dy = v.y - speler.y, d = Math.hypot(dx, dy);
    if (d > KRUIS_M || d < 1) continue;
    const dwars = Math.abs(dx * -sa + dy * ca) / d;   // 1 = precies opzij van jou (kruisend), 0 = recht voor of achter je
    if (dwars < 0.5) continue;
    kandidaten.push({ x: v.x, y: v.y, d });
  }
  kandidaten.sort((a, b) => a.d - b.d);
  const claxon = kandidaten.slice(0, 2).map(({ x, y }) => ({ x, y }));
  const tekst = claxon.length ? ZINNEN[Math.abs(Math.floor(zaad)) % ZINNEN.length] : MOMPEL;
  return { claxon, tekst };
}

// Voorvallen in de bus (#1631, mensen in het OV): af en toe gebeurt er bij een halte iets kleins in de bus, zodat de lijn leeft. Pure keuze zonder DOM,
// THREE of klok (scripts/busvoorval_test.mjs): hoogstens één voorval per halte, nooit twee haltes achter elkaar, nooit twee keer hetzelfde in één rondje.
// Alleen tekst en sfeer: geen loon, geen straf en geen voortgang (geldnorm #1648). Verzonnen mensen, geen echte merken of personen, altijd zomer.
// Samen spelen: het voorval hoort bij de dienst van de chauffeur en komt als gewone melding bij wie aan boord is; niemand krijgt er iets voor.
export const VOORVAL_KANS = 0.35;
export const VOORVALLEN = Object.freeze([
  { id: 'tas', tekst: 'Een jongen laat zijn rugzak in het gangpad staan. Iemand zet hem netjes op de bank.', soort: 'sfeer' },
  { id: 'ijsje', tekst: 'Achterin deelt een meisje haar ijsje met haar kleine broertje. Het ijsje is niet helemaal eerlijk verdeeld.', soort: 'sfeer' },
  { id: 'fiets', tekst: 'Een man wil zijn fiets mee de bus in. De chauffeur kijkt. De man kijkt terug. De fiets blijft buiten.', soort: 'sfeer' },
  { id: 'ventilator', tekst: 'Iemand zet het raampje open voor wat koelte. Het is zomer, het helpt een beetje.', soort: 'sfeer' },
  { id: 'telefoon', tekst: 'Een dame belt haar zus, op de speaker. De hele bus weet nu wie er zaterdag komt eten.', soort: 'sfeer' },
  { id: 'hond', tekst: 'Een grote hond mag mee en gaat voor de achterdeur liggen. Niemand durft er iets van te zeggen.', soort: 'sfeer' },
  { id: 'student', tekst: 'Een student slaapt in en wordt twee haltes later wakker. Hij mompelt iets over een tentamen.', soort: 'sfeer' },
  { id: 'dankjewel', tekst: 'Een oudere meneer bedankt de chauffeur bij het uitstappen met een knik die iets zegt.', soort: 'sfeer' },
]);

export const nieuwVoorval = () => ({ sinds: 99, gehad: [] });

// st: nieuwVoorval() (per rondje). Roep dit één keer per halte aan. rng() is 0..1. Geeft { id, tekst } of null.
export function kiesVoorval(st, rng = Math.random) {
  if (!st) return null;
  st.sinds += 1;
  if (st.sinds < 2) return null;
  if (rng() >= VOORVAL_KANS) return null;
  const vrij = VOORVALLEN.filter((v) => !st.gehad.includes(v.id));
  if (!vrij.length) return null;
  const v = vrij[Math.min(vrij.length - 1, Math.floor(rng() * vrij.length))];
  st.gehad.push(v.id); st.sinds = 0;
  return { id: v.id, tekst: v.tekst };
}

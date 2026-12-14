// Speeltijd (#1647): hoeveel speluren zijn er echt gespeeld tussen twee metingen van de klok? Slapen, de trein en een cheat zetten
// de klok in een keer vooruit; dat is geen speeltijd en laat de akker niet rijpen of het passieve inkomen niet doortikken.
// Puur en node-veilig. De klok loopt hooguit paceAt(uur) speluren per echte minuut (clockpace.js); wat sneller gaat dan dat is een sprong.
import { paceAt } from './clockpace.js';

// Ruimte voor een haperend beeld: een tik die tot anderhalf keer zo lang duurt als de echte tijd mag nog.
const RUIMTE = 1.5;
// Zonder echte tijd erbij (een eerste meting, een kapotte w.time): alleen een kleine stap telt als spelen, een sprong niet.
const KLEINE_STAP = 0.25;

// dUren: de stap van de klok (0..24, al rond de middernacht gewikkeld); dtEcht: echte seconden tussen de metingen of null; uur: de klok voor de stap.
export function speelUren(dUren, dtEcht, uur) {
  if (!Number.isFinite(dUren) || dUren <= 0) return 0;
  if (!Number.isFinite(dtEcht) || dtEcht < 0) return dUren < KLEINE_STAP ? dUren : 0;
  const hoogst = (dtEcht * paceAt(uur) * RUIMTE) / 60;
  return Math.min(dUren, hoogst);
}

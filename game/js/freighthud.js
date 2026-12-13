// Vracht: wat de rit al uitrekent, zichtbaar maken (#1630). Pure functies, zonder wereld, klok of DOM; sidejob_vracht.js tekent de regel.
// - urgentie: hoeveel tijd er nog is voor de deadline van de opdracht, en of het krap of te laat is (settle() rekent te laat al af).
// - etappes: een lange rit in stukken van hooguit 35 minuten echte tijd (vergelijk-vracht 5): zo duurt een landelijke rit nooit uren achter elkaar.
// Samen spelen: alles per speler en lokaal; een bijrijder ziet de regel van de chauffeur via de bestaande snapshot, het rekent niets bij de host.
// Test: scripts/freighthud_test.mjs.
export const KRAP_VANAF = 0.2;     // deel van de deadline dat nog over is waaronder het "krap" heet
export const ETAPPE_MAX_S = 35 * 60;
export const ETAPPE_MIN_S = 25 * 60;

export function urgentie({ deadlineS, verstrekenS }) {
  if (!(deadlineS > 0) || !Number.isFinite(verstrekenS)) return { stand: 'onbekend', over: 0, tekst: '' };
  const over = Math.round(deadlineS - Math.max(0, verstrekenS));
  const min = (s) => Math.max(1, Math.ceil(Math.abs(s) / 60));
  if (over < 0) return { stand: 'laat', over, tekst: `${min(over)} min te laat` };
  if (over <= deadlineS * KRAP_VANAF) return { stand: 'krap', over, tekst: `nog ${min(over)} min, het wordt krap` };
  return { stand: 'ruim', over, tekst: `nog ${min(over)} min` };
}

// Een rit van totaalS seconden echte rijtijd in gelijke etappes van 25 tot 35 minuten; korter dan 35 minuten is één etappe.
// Geeft { etappes, elkS } (elkS is de duur van één etappe); de pauze tussen twee etappes is een truckstop.
export function etappes(totaalS) {
  if (!(totaalS > 0)) return { etappes: 0, elkS: 0 };
  const n = Math.max(1, Math.ceil(totaalS / ETAPPE_MAX_S));
  return { etappes: n, elkS: Math.round(totaalS / n) };
}

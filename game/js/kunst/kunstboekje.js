// Het boekje van de Kunstroute (#1733): wat de speler al ontdekte, als blok onder Prestaties. Puur: kunst3d.js geeft de rijen door zodra de kunst geladen is.
// Samen spelen: per speler; de set 'kunstwerken' staat in de eigen prestaties van dit apparaat (#429), er gaat niets over het net.
import { escapeHtml as esc } from '../htmlescape.js';
import { ontdekTekst } from './kunstdata.js';

const KUNST_TOTAAL = 100;
let rijen = [];
export function zetKunstRijen(lijst) { rijen = Array.isArray(lijst) ? lijst : []; }

// ids: de ontdekte kunstwerken van deze speler. Geeft { aantal, totaal, regels } op plaats en naam.
export function kunstBoekjeModel(ids, lijst = rijen) {
  const set = new Set(ids || []);
  const regels = lijst.filter((r) => set.has(r.id)).map((r) => ({ id: r.id, titel: r.naam, tekst: ontdekTekst(r), plaats: r.plaats })) // als boekRegel (kunstplan.js), zonder de kaartcode mee te laden
    .sort((a, b) => String(a.plaats).localeCompare(String(b.plaats), 'nl') || String(a.titel).localeCompare(String(b.titel), 'nl'));
  return { aantal: set.size, totaal: KUNST_TOTAAL, regels };
}

export function kunstBoekjeHtml(model) {
  if (!model.aantal) return '<p class="m-note">Nog niets ontdekt. Loop eens langs een standbeeld of een fontein.</p>';
  const nog = Math.max(0, model.totaal - model.aantal);
  return `<p class="m-note">${model.aantal} van de ${model.totaal} ontdekt${nog ? `, nog ${nog} te gaan` : ''}.</p>`
    + model.regels.map((r) => `<div class="m-li"><span class="nm">${esc(r.titel)}<span class="mut">${esc(r.tekst)}</span></span></div>`).join('');
}

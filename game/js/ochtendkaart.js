// De ochtendkaart (#1623): elke ochtend een kaartje met hooguit vier regels uit gegevens die er al zijn: de dag, wat er vandaag
// is, wat er komt en eventueel regels van andere systemen (ochtendRegels(extra)). Pure functie, zonder wereld, klok of DOM.
// Samen spelen: per speler en lokaal; een gast krijgt zijn eigen kaart uit zijn eigen kalender (de dag is gezamenlijk, de regels niet).
// Test: scripts/ochtendkaart_test.mjs.
export const OCHTEND_MAX_REGELS = 4;

// info: calendar.formatDay(n); special: calendar.specialDay(n) of null; komt: calendar.upcomingSpecials(n, k) ([{ s, from, label }]);
// extra: losse regels van andere systemen (bijv. het spaardoel). Geeft { titel, regels } of null (geen kaart zonder regels).
export function ochtendKaart({ info, special = null, komt = [], extra = [], dag = 1 } = {}) {
  if (!info || !info.long) return null;
  const regels = [];
  if (special && special.name) regels.push(`Vandaag: ${special.name}.`);
  const volgend = (komt || []).find((k) => k && k.s && k.s.name && !(special && special.id === k.s.id));
  if (volgend) regels.push(`Straks: ${volgend.s.name}${volgend.label ? ' (' + volgend.label + ')' : ''}.`);
  for (const e of extra || []) if (typeof e === 'string' && e.trim()) regels.push(e.trim());
  if (!regels.length) return null;
  return { id: 'ochtend-' + dag, titel: info.long, regels: regels.slice(0, OCHTEND_MAX_REGELS) };
}

// De dagstaat bij het slapen (#1623): wat je vandaag deed, uit tellers die al bestaan. stand en eerder: { geld, missies, ... }.
// Alleen regels met een positieve verandering; hooguit vier; null als er niets te melden is.
export function dagStaat({ nu = {}, eerder = {} } = {}) {
  const verschil = (k) => (Number.isFinite(nu[k]) && Number.isFinite(eerder[k]) ? nu[k] - eerder[k] : 0);
  const regels = [];
  const geld = verschil('geld');
  if (geld > 0) regels.push(`Je verdiende \u20ac${Math.round(geld).toLocaleString('nl-NL')}.`);
  else if (geld < 0) regels.push(`Je gaf \u20ac${Math.round(-geld).toLocaleString('nl-NL')} uit.`);
  const missies = verschil('missies');
  if (missies > 0) regels.push(missies === 1 ? 'Je rondde een verhaalstap af.' : `Je rondde ${missies} verhaalstappen af.`);
  const prestaties = verschil('prestaties');
  if (prestaties > 0) regels.push(prestaties === 1 ? 'Je haalde een prestatie.' : `Je haalde ${prestaties} prestaties.`);
  const km = verschil('km');
  if (km >= 1) regels.push(`Je reed ${Math.round(km)} km.`);
  if (!regels.length) return null;
  return { titel: 'Je dag', regels: regels.slice(0, OCHTEND_MAX_REGELS) };
}

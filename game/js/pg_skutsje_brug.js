// De brug in de skûtsje-sprint als strook (#989): wie de brug niet ziet openen weet niet waarom hij moet wachten.
// Puur: pg_skutsje.js geeft de afstand `w` (m) tot het dek, of de brug open is en over hoeveel seconden hij opent (null = niet aangevraagd).
export const BRUG_ZICHT_M = 160;
const REMT_M = 24; // zoals BRIDGE_HOLD_M in pg_skutsje.js: zo dichtbij moet je stilstaan

export function brugStrook(brug) {
  if (!brug || brug.open || !(brug.w >= 0) || brug.w > BRUG_ZICHT_M) return '';
  const wacht = brug.w < REMT_M;
  const s = Number.isFinite(brug.secs) && brug.secs > 0 ? Math.max(1, Math.round(brug.secs)) : null;
  const tekst = wacht ? (s ? `Wacht: brug opent over ${s} s` : 'Wacht: brug gaat open') : (s ? `Brug dicht, opent over ${s} s` : `Brug dicht, nog ${Math.round(brug.w)} m`);
  return `<div class="pg-order" role="status" aria-label="${tekst}"><span class="${wacht ? 'nu' : ''}">${tekst}</span></div>`;
}

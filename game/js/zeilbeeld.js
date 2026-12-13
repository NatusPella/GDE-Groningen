// Het zeil leeft (#1636): wat de zeilregels al uitrekenen (helling, omslaan) zie je aan de boot. Pure functies zonder imports;
// scene3d/boatbuoy3d.js telt de uitkomst bij de rol van de romp. Een gast tekent de boten van anderen uit dezelfde velden van
// de momentopname (helling, omgeslagen) of rekent hem uit koers en wind; er komt geen nieuw veld in het bericht.
export const HELLING_ROL = 0.45;      // rad per eenheid helling (0,55 is net voor het omslaan: ruim 14 graden)
export const OMSLAG_ROL = 1.25;       // rad (ruim 70 graden): de boot ligt plat op het water, nat maar zonder leed
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

// v: { helling, omgeslagen (s), zeilTrim }. Geeft de extra rol (rad), met teken van de helling.
export function zeilRol(v) {
  if (!v || !Number.isFinite(v.helling)) return 0;
  const h = clamp(v.helling, -0.8, 0.8);
  if (v.omgeslagen > 0) return Math.sign(h || 1) * OMSLAG_ROL * clamp(v.omgeslagen / 0.6, 0, 1) ;
  return h * HELLING_ROL;
}

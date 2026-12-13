// De gezien-meter van de heist (#989): een bewaker of camera ziet je niet meer in één beeld, maar de meter loopt vol zolang je in zijn
// zicht staat en loopt leeg als je uit het zicht bent. Vol = gezien (terug het donker in). Puur: geen three, geen DOM.
export const GEZIEN_VUL_S = 0.7;   // zo lang in het zicht voor je gezien bent (voorheen meteen)
export const GEZIEN_LEEG_S = 1.6;  // zo lang uit het zicht voor de meter weer leeg is
export const GEZIEN_LETOP = 0.6;   // vanaf hier waarschuwt de meter ("bijna gezien")

const klem = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

// Eén stap. `m` is de stand (0 tot 1), `zichtbaar` of een toeziende wacht je nu ziet, `dt` in seconden.
// Geeft { m, gezien }: gezien is waar op het moment dat de meter vol raakt (de aanroeper zet hem dan terug op 0).
export function gezienStap(m, zichtbaar, dt, { vul = GEZIEN_VUL_S, leeg = GEZIEN_LEEG_S } = {}) {
  const stap = Number.isFinite(dt) && dt > 0 ? dt : 0;
  const nu = klem((Number.isFinite(m) ? m : 0) + (zichtbaar ? stap / vul : -stap / leeg));
  return nu >= 1 ? { m: 1, gezien: true } : { m: nu, gezien: false };
}

// De invoer voor de regelwidget (type limiet): procenten, waarschuwing vanaf 60 %.
export function gezienInvoer(m) {
  return { waarde: Math.round(klem(m) * 100), limiet: 100, marge: Math.round((1 - GEZIEN_LETOP) * 100), eenheid: '%', label: 'Gezien', icoon: 'oog', woorden: ['bijna gezien', 'gezien'] };
}

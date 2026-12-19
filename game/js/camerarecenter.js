// Terugdraaien van de camera achter een voertuig, instelbaar (#1616, A075). Na het rondkijken met de muis of de rechterstick draait de
// voertuigcamera vanzelf terug naar achter de auto (scene3d.js): na 1,7 s stilstand, trager bij hoge snelheid. Wie liever zelf de blik
// houdt, of juist snel weer recht achter de auto wil, kiest hier. Puur: een keuze (setting cameraTerug) naar twee getallen.
//   normaal: zoals het was; snel: de helft van de wachttijd en een kwart sneller terug; traag: de dubbele wachttijd en trager terug;
//   uit: de blik blijft waar je hem zette (Achterom kijken werkt gewoon).
// Samen spelen: de camera is van jou alleen; niets over het net.
export const TERUG_KEUZES = Object.freeze(['normaal', 'snel', 'traag', 'uit']);
export const TERUG = Object.freeze({
  normaal: { wacht: 1, tempo: 1 },
  snel: { wacht: 0.5, tempo: 1.25 },
  traag: { wacht: 2, tempo: 0.6 },
  uit: { wacht: Infinity, tempo: 0 },
});
export const terugKeuze = (k) => (TERUG_KEUZES.includes(k) ? k : 'normaal');
// delay: de gewone wachttijd (s), rate: de gewone terugdraaisnelheid (1/s). Geeft { delay, rate } voor deze keuze.
export function terugInstelling(keuze, delay, rate) {
  const t = TERUG[terugKeuze(keuze)];
  return { delay: delay * t.wacht, rate: rate * t.tempo };
}

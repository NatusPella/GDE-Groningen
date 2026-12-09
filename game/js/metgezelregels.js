// Regels voor de metgezel (Tammo of Tessa naast de speler; companion.js), puur en zonder DOM of three: scripts/metgezel_test.mjs.
//
// Aanrijding (23-11, akte 1 op eindniveau): in de beelden van M03 stond 'Tessa is aangereden!' terwijl de speler niets deed. Het
// verkeer van de stad remt voor de speler maar niet voor de metgezel die een paar meter achter hem loopt; bij het oversteken, bij het
// neerzetten naast de speler (een missiestart, een warp) of als ze naar de auto loopt kon een passerende auto haar raken. Dat is geen
// keuze van de speler en het past niet bij "satire, geen leed" (constitutie 6). Nu telt een aanrijding alleen als een SPELER rijdt
// (de eigen auto, een meespeler): het stadsverkeer duwt haar opzij zoals een geparkeerde auto, en ze stapt zelf uit de weg.
//
// v: het voertuig; spelerRijdt: zit er een speler (van deze wereld of een meespeler) achter het stuur.
export const RAAK_SNELHEID = 4; // m/s: langzamer duwt alleen (zoals een fiets of een geparkeerde auto)
export function aanrijdingTelt(v, spelerRijdt) {
  if (!v || v.wrecked || v.isBike || v.isScooter) return false;
  if (Math.abs(v.speed || 0) < RAAK_SNELHEID) return false;
  return !!spelerRijdt;
}

// Wie zit er achter het stuur: de eigen speler ('player'), een meespeler (een slotnummer) of het voertuig waar de hoofdspeler in zit.
export const spelerAchterStuur = (v, hoofdVoertuig) => !!v && (v.driver === 'player' || typeof v.driver === 'number' || (hoofdVoertuig != null && v === hoofdVoertuig));

// Niet door de speler heen (kwaliteitsronde 0.70, scorekaart personages punt 7: "Tessa rent door Tammo heen"). De persoonlijke ruimte in
// companion.js is een zachte duw die in de snelheidsgrens meeschaalt; een inhaalsprint langs een pad dat door de speler loopt ging er
// dwars doorheen. Dit is de harde grens: binnen CONTACT_M (lijf tegen lijf) gaat het deel van de snelheid (ten opzichte van de speler)
// dat naar hem toe wijst eruit. Wat overblijft is langs hem heen: ze loopt om hem heen en schuift niet door hem.
// c, p: { x, y }; vx, vy: haar gewenste snelheid; pvx, pvy: die van de speler. Geeft [vx, vy].
export const CONTACT_M = 0.6;
export function nietDoorSpeler(c, vx, vy, p, pvx = 0, pvy = 0) {
  const dx = c.x - p.x, dy = c.y - p.y, d = Math.hypot(dx, dy);
  if (!(d < CONTACT_M) || d < 1e-4 || !Number.isFinite(vx) || !Number.isFinite(vy)) return [vx, vy];
  const nx = dx / d, ny = dy / d, rvx = vx - (pvx || 0), rvy = vy - (pvy || 0), toward = rvx * nx + rvy * ny;
  if (toward >= 0) return [vx, vy];
  return [vx - toward * nx, vy - toward * ny];
}

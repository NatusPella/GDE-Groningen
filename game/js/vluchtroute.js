// De straat reageert op gevaar (#1627, bevindingen 3 en 20): een voetganger die schrikt vlucht langs de stoep, niet over het asfalt onder het
// verkeer door, en rent (geen jog). Pure keuze van de looprichting en het tempo; pedestrians.js geeft de kaartvragen mee. Elke speler is een mogelijke
// bron (gevaarlijst.js); dit gaat alleen over wat de voetganger doet, niets over het net en niets per host. Test: scripts/vluchtroute_test.mjs.

export const VLUCHT_RENTEMPO = 5.2;  // m/s basis: een rennende voetganger (de speler loopt 3,5 en sprint 6,8; de agent sprint 6)
export const VLUCHT_PROBE_NABIJ = 1.6; // m: zo ver vooruit kijken voor een gebouw of water
export const VLUCHT_PROBE_VER = 4.5;   // m: zo ver vooruit kijken voor het asfalt
const OFFSETS = [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2];

// De looprichting (rad) bij het vluchten. weg: de richting recht van het gevaar af. kaart: { geblokkeerd(x, y), opRijbaan(x, y) } (gebouw of water; asfalt voor auto's).
// Voorkeur in drie lagen: 1) vrij en geen rijbaan dichtbij of verder weg, 2) vrij en niet op de rijbaan, 3) alleen vrij (zoals voorheen). Binnen een laag de
// kleinste afwijking van de rechte weg. Staat de voetganger zelf op de rijbaan, dan telt laag 1 en 2 ook als "de rijbaan af".
export function vluchtHoek(ped, weg, kaart) {
  if (!ped || !Number.isFinite(weg) || !kaart) return Number.isFinite(weg) ? weg : 0;
  let laag2 = null, laag3 = null;
  const staatOpWeg = !!kaart.opRijbaan(ped.x, ped.y);
  for (const off of OFFSETS) {
    const a = weg + off;
    const cx = Math.cos(a), cy = Math.sin(a);
    const nx = ped.x + cx * VLUCHT_PROBE_NABIJ, ny = ped.y + cy * VLUCHT_PROBE_NABIJ;
    if (kaart.geblokkeerd(nx, ny)) continue;
    const nabijWeg = !staatOpWeg && kaart.opRijbaan(nx, ny); // wie al op het asfalt staat, kijkt alleen naar waar de rijbaan ophoudt
    if (!nabijWeg) {
      if (!kaart.opRijbaan(ped.x + cx * VLUCHT_PROBE_VER, ped.y + cy * VLUCHT_PROBE_VER)) return a; // laag 1
      if (laag2 == null) laag2 = a;
    } else if (laag3 == null) laag3 = a;
  }
  return laag2 != null ? laag2 : laag3 != null ? laag3 : weg;
}

// Het tempo van een vluchtende voetganger: rennen, met een eigen ritme per persoon (spreiding 0,85 tot 1,2 uit de aanroeper).
export const vluchtTempo = (spreiding = 1) => VLUCHT_RENTEMPO * (Number.isFinite(spreiding) ? spreiding : 1);

// Samen spelen (#872): labels boven een speler en bij een ping hebben een vaste kaart.
// Deze pure functie past de tekst daaraan aan: eerst wordt het lettertype kleiner tot de
// tekst binnen de breedte past, en pas als dat niet lukt kort ze in met een ellipsis.
// `meet(tekst, px)` meet de breedte in kaartpixels (in de browser: canvas.measureText).
// Zo blijven lange online-namen leesbaar in plaats van buiten het vlak te vallen.
const ELLIPSIS = '…';

export function pasLabel(tekst, { maxBreedte, px = 34, minPx = 18, meet, stap = 1, ellipsis = ELLIPSIS } = {}) {
  const heel = String(tekst == null ? '' : tekst) || '?';
  const basis = Math.max(1, Math.round(px));
  if (typeof meet !== 'function' || !(maxBreedte > 0)) return { tekst: heel, px: basis };
  const min = Math.max(1, Math.min(basis, Math.round(minPx)));
  const af = Math.max(1, Math.floor(stap));
  let maat = basis;
  while (maat > min && meet(heel, maat) > maxBreedte) maat = Math.max(min, maat - af);
  let uit = heel;
  if (meet(uit, maat) > maxBreedte) {
    const puntjes = String(ellipsis || ELLIPSIS);
    while (uit.length > 1 && meet(uit + puntjes, maat) > maxBreedte) uit = uit.slice(0, -1);
    // past zelfs één teken met puntjes niet, dan blijft het eerste teken over; zo blijft
    // het label altijd binnen de kaart, ook bij een extreme naam.
    uit = meet(uit + puntjes, maat) <= maxBreedte ? uit + puntjes : uit.slice(0, 1);
  }
  return { tekst: uit, px: maat };
}

// F3e (#1474): het naamlabel boven een medespeler had een vaste maat in de wereld (1,8 bij 0,45 m). Van dichtbij werd de naam daardoor
// enorm (op 2 m ruim 70 px letters, groter dan elke kop in de HUD) en veraf onleesbaar klein. Nu schaalt het label met de afstand: de
// letters op het scherm blijven tussen LABEL_PX.min en LABEL_PX.max, de vloer en de kop van de HUD-kaartrollen (ui-taal.md: 13 px vloer,
// 16 px body, 21 px titel). Daartussen gedraagt het label zich als een gewoon ding in de wereld (verder weg is kleiner).
//   afstand: meters van de camera tot het label; fovGraden: verticale beeldhoek; schermPx: hoogte van het beeld in CSS-pixels;
//   hoogte: de hoogte van het label in de wereld bij schaal 1; tekstDeel: welk deel daarvan de letters zijn (34 px op een kaart van 64).
// Geeft de factor voor de schaal van het label (1 = de oude vaste maat).
export const LABEL_PX = Object.freeze({ min: 15, max: 21 });
export function labelSchaal({ afstand, fovGraden, schermPx, hoogte = 0.45, tekstDeel = 34 / 64, minPx = LABEL_PX.min, maxPx = LABEL_PX.max } = {}) {
  if (!(afstand > 0) || !(fovGraden > 0 && fovGraden < 180) || !(schermPx > 0) || !(hoogte > 0) || !(tekstDeel > 0)) return 1;
  const pxPerMeter = schermPx / (2 * Math.max(0.05, afstand) * Math.tan((fovGraden * Math.PI) / 360));
  const letters = hoogte * tekstDeel * pxPerMeter;
  const doel = Math.min(maxPx, Math.max(minPx, letters));
  return doel / letters;
}

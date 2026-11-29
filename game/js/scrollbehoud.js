// De scrollstand blijft staan als een paneel opnieuw wordt getekend (29-11, melding eigenaar: boerderijoverzicht scrolt niet normaal).
// Een paneel dat na elke klik zijn innerHTML vervangt zet de scrollbalk weer bovenaan; in een lange lijst raak je zo je plek kwijt na Kies,
// Koop of Aannemen. Dit bewaart scrollTop van het scrollgebied en zet hem na het tekenen terug (begrensd op de nieuwe hoogte), en houdt het
// element met focus in beeld, alleen binnen dat gebied: nooit het hele menublad (#906). Puur (objecten met scrollTop, clientHeight,
// scrollHeight en getBoundingClientRect): scripts/scrollbehoud_test.mjs test het zonder DOM. Focus zelf bewaart focusbehoud.js.

/** Vóór het tekenen aanroepen met het scrollgebied; geeft een functie voor erna. `zelfde` false (ander onderdeel) zet de stand op boven. */
export function bewaarScroll(gebied, zelfde = true) {
  if (!gebied) return () => {};
  const top = zelfde ? gebied.scrollTop || 0 : 0;
  return (nieuw = gebied) => {
    if (!nieuw) return;
    const max = Math.max(0, (nieuw.scrollHeight || 0) - (nieuw.clientHeight || 0));
    nieuw.scrollTop = Math.min(top, max);
  };
}

/** Is het element helemaal zichtbaar in het gebied? */
export function inBeeld(gebied, el, marge = 0) {
  if (!gebied || !el || !el.getBoundingClientRect || !gebied.getBoundingClientRect) return true;
  const r = el.getBoundingClientRect(), s = gebied.getBoundingClientRect();
  return r.top >= s.top + marge && r.bottom <= s.bottom - marge;
}

/** Scrol het gebied (alleen dat) zo ver dat het element zichtbaar is; geeft de nieuwe scrollTop terug. */
export function houInBeeld(gebied, el, marge = 8) {
  if (!gebied || !el || !el.getBoundingClientRect || !gebied.getBoundingClientRect) return null;
  const r = el.getBoundingClientRect(), s = gebied.getBoundingClientRect();
  if (r.top < s.top + marge) gebied.scrollTop -= (s.top + marge) - r.top;
  else if (r.bottom > s.bottom - marge) gebied.scrollTop += r.bottom - (s.bottom - marge);
  return gebied.scrollTop;
}

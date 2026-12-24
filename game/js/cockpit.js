// #632: één cockpit-rand voor de bus, de heli en het vliegtuig: donkere plaat, sfeerrand en een
// maatlijn/patroon uit de bestaande sfeertabellen. Alleen tokens en chroom, geen eigen font of keycap;
// de kanalen zetten deze klasse op hun eigen paneel. Eén keer in de kop van het document.
export const COCKPIT_CLASS = 'cockpit-frame';

let gedaan = false;
export function mountCockpitCss() {
  if (gedaan || typeof document === 'undefined') return;
  gedaan = true;
  }

// Voertuiggeluid tijdens een cutscene (eigenaar 29-11: "soms blijft het motorgeluid tijdens een cutscene spelen").
// Een cutscene met pause:true zet de wereld stil (cinematics.js pauseOn: world.cinematicPause). De motor- en voertuiglussen
// keken alleen naar world.paused en bleven dan, op halve sterkte, stationair doorlopen (de speler zit nog in de auto,
// het verkeer idle't, sirene, rotor en bootmotor ook). Eén plek beslist nu: zolang een pauzerende scène loopt zijn alle
// voertuiglussen stil. Bij het einde (of overslaan, of vervangen) valt cinematicPause weg en volgen de lussen weer de
// werkelijke stand van de wereld. Een scène die zelf een voertuig laat rijden gebruikt het scène-eigen geluid
// (cutscenesfx.js), niet deze lussen. Scènes zonder pauze (carbidintro, reisrit, treinrit) laten het voertuiggeluid staan.
// Puur: audio.js, sfx/sky.js en sfx/aircraft.js lezen de stand via cutStil().

// de lussen die dit regelt, met hun plek; de test loopt hierdoor
export const VOERTUIG_LUSSEN = ['motor', 'motorlaag', 'ritmotor', 'banden', 'rommel', 'wind', 'sirene', 'verkeer', 'rotor', 'vliegtuig', 'bootmotor', 'zeil', 'peddel'];

// moet het voertuiggeluid zwijgen voor deze wereld?
export function cutStilVoor(world) {
  return !!(world && world.cinematicPause);
}

// de gewenste stand van één lus: gate (0 of 1) boven op wat de lus zelf wil
export function lusPoort(lus, world) {
  if (!VOERTUIG_LUSSEN.includes(lus)) return 1;
  return cutStilVoor(world) ? 0 : 1;
}

let nu = false;
// updateWorldMixers (audio.js) zet de stand één keer per mixronde; de sfx-modules lezen hem
export function zetCutStil(world) { nu = cutStilVoor(world); return nu; }
export function cutStil() { return nu; }

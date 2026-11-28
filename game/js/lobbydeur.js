// E bij de lobbydeur van het flatgebouw (#1431): deur of voertuig? Puur, zonder wereld; scripts/lobbydeur_test.mjs.
// Staat er een scooter of auto naast je en je staat bij de deur, dan gaat de deur voor als je een thuisstap speelt (het verhaal wil dat je
// naar binnen gaat; de stap staat stil tot je boven bent) of als de deur zelf al "Naar binnen" toont. Anders blijft het voertuig voorgaan.
export const LOBBY_R = 1.8; // m: waar de prompt "Naar binnen" verschijnt
export const LOBBY_R_THUIS = 3; // m: ruimer bij een thuisstap, zodat een scooter naast de deur de deur niet blokkeert

export const lobbyRadius = (thuisStap) => (thuisStap ? LOBBY_R_THUIS : LOBBY_R);

// afstand: meters tot het gebruikspunt van de deur; opVoet: niet in een voertuig of water.
export function deurGaatVoor({ afstand, thuisStap, opVoet }) {
  if (!opVoet || !Number.isFinite(afstand)) return false;
  return afstand < lobbyRadius(thuisStap);
}

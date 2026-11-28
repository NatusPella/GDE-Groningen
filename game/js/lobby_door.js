// E bij de lobbydeur van het flatgebouw (#1431): deur of voertuig? Puur, zonder wereld; scripts/lobby_door_test.mjs.
// Staat er een scooter of auto naast je en je staat bij de deur, dan gaat de deur voor als je een thuisstap speelt (het verhaal wil dat je
// naar binnen gaat; de stap staat stil tot je boven bent) of als de deur zelf al "Naar binnen" toont. Anders blijft het voertuig voorgaan.
export const LOBBY_R = 1.8; // m: waar de prompt "Naar binnen" verschijnt
export const LOBBY_R_THUIS = 3; // m: ruimer bij een thuisstap, zodat een scooter naast de deur de deur niet blokkeert

export const lobbyRadiusFor = (homeStep) => (homeStep ? LOBBY_R_THUIS : LOBBY_R);

// distance: meters tot het gebruikspunt van de deur; onFoot: niet in een voertuig of water.
export function doorGoesFirst({ distance, homeStep, onFoot }) {
  if (!onFoot || !Number.isFinite(distance)) return false;
  return distance < lobbyRadiusFor(homeStep);
}

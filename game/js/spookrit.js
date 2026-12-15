// Spookrijder voor een rit of race met een eindtijd (#1686, #1629): dezelfde spookauto als bij de driftzones en de kartbaan, nu ook voor de ringrace
// en de Hogelandrit. Het opnemen, afspelen en bewaren staat in ghostreplay.js; hier zit alleen het lijmwerk dat elke activiteit anders zelf zou
// herhalen: één opname per rit, de pose van je beste rit op dezelfde looptijd, en bewaren als de nieuwe rit sneller was.
// Samen spelen: per speler en lokaal, in de eigen opslag (gde-ghosts-v1). Een gast die via de gastheer start rijdt geen spook (geen opname);
// een wedstrijd tegen elkaar heeft zijn eigen uitslag. Puur: opslag en tijd komen van buiten, geen DOM en geen THREE.
import { createRecorder, recordGhost, finishGhost, ghostAt, loadGhost, saveGhost } from './ghostreplay.js';
import { KEYS } from './storagekeys.js';

// localStorage kan geblokkeerd zijn (tests, privévenster): dan is er geen spook en gaat er niets mis
export function spookOpslag() {
  try { return localStorage; } catch { return { getItem: () => null, setItem: () => {} }; }
}

// Een nieuwe rit: de opname van nu en het spook van je beste rit tot nu toe (of null).
export function spookStart(opslag, id) {
  return { id, rec: createRecorder(), ghost: loadGhost(opslag, id, KEYS.ghosts), saved: false };
}

// Elk beeld van de rit: leg de plek vast en geef de pose van het spook op dezelfde tijd (null als er geen is of het spook klaar is).
export function spookStap(s, t, x, y, a) {
  if (!s || !Number.isFinite(t) || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  recordGhost(s.rec, t, x, y, Number.isFinite(a) ? a : 0);
  const g = s.ghost ? ghostAt(s.ghost, t) : null;
  return g ? { x: g.x, y: g.y, a: g.a } : null;
}

// Rit uit: bewaar hem als hij sneller was dan je beste. Geeft true als er een nieuw spook is.
export function spookKlaar(opslag, s, totaal) {
  if (!s || s.saved || !(totaal > 0)) return false;
  s.saved = true;
  return saveGhost(opslag, s.id, finishGhost(s.rec, totaal), KEYS.ghosts);
}

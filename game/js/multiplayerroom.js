// Samen spelen: de kamer-/verdiepingscode van een speler binnen (#1150, #1556, opdracht 19-12). Twee bytes: de verdieping (6 bits, 0..63) en het
// appartement op die verdieping (10 bits, 0 = de gang of het pand zelf). 0 is "niet op een verdieping of in een appartement": een gewoon
// interieur of buiten. De snapshot (net/codec.js) draagt hem per speler als er iemand binnen een verdieping of appartement is; een medespeler
// in hetzelfde pand maar op een andere verdieping of in een ander appartement staat op dezelfde x en y (de ruimtes liggen in elkaars
// voetafdruk) en wordt daarom niet getekend (sameRoom). Puur, geen netwerk; geen hostrecht: elke speler meldt zijn eigen code.
export const ROOM_NONE = 0;
export const roomCode = (floor = 0, aptNumber = 0) => {
  const f = Math.max(0, Math.min(63, floor | 0)), k = aptNumber > 0 ? Math.max(1, Math.min(1023, (aptNumber | 0) % 100)) : 0;
  return f === 0 && k === 0 ? ROOM_NONE : ((f << 10) | k) & 0xffff;
};
export const roomFloor = (code) => ((code | 0) >> 10) & 63;
export const roomApt = (code) => (code | 0) & 1023;
// Zien twee spelers elkaar? Alleen als ze in dezelfde ruimte zijn; wie geen code heeft (buiten, een gewoon interieur) ziet en wordt gezien
// zoals altijd, behalve door iemand op een verdieping of in een appartement (die staat hoger of in een andere kamer).
export const sameRoom = (a, b) => (a | 0) === (b | 0);

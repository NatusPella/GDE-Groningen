// Seeded random (mulberry32): één klein bestand, zodat devflags.js het kan laden zonder de hele
// spelbot-logica (botlogic.js, 82 kB) voor elke speler binnen te halen (#1654). Pure functie, geen imports.
// Dezelfde seed geeft voor alle spelers dezelfde reeks.
export function seededRandom(seed = 1) {
  let a = (Number(seed) || 1) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

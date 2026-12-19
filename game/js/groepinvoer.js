// Samen spelen (#492, #1560): de invoer van een gastgroep in zijn eigen opdracht (missions.js). De toetsen van de gast komen als berichten
// binnen en zijn voor de opdracht van dit beeld; wat de opdracht niet las (neemRest) is geen toets voor later maar voor de gast zelf
// (in- of uitstappen). Pure logica, geen DOM.
export function maakGroepInvoer() {
  const q = new Map();
  return {
    _q: q,
    push(k) { q.set(k, Math.min(2, (q.get(k) || 0) + 1)); }, // een dubbele druk telt, een stapel niet
    wasPressed(k) { const n = q.get(k) || 0; if (!n) return false; q.set(k, n - 1); return true; },
    consume(k) { const n = q.get(k) || 0; if (n > 0) q.set(k, n - 1); },
    // wat dit beeld door de opdracht niet gelezen is: de lijst toetsen (en de rij is leeg)
    neemRest() { const uit = []; for (const [k, n] of q) for (let i = 0; i < n; i++) uit.push(k); q.clear(); return uit; },
    isDown: () => false,
    axis: () => [0, 0],
  };
}

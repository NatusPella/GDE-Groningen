// Het ding lokt je (#1641): een onbewaakte vondst in de buurt tinkelt zacht, vaker en hoger naarmate je dichterbij komt, en
// het pakken heeft een eigen klank. Puur: geen audio, geen wereld; audio.js speelt de 'lok'- en 'lokpak'-gebeurtenissen af en
// achievementtracker.js (eierballen) zet ze in de wachtrij. Alleen voor wie te voet is: in een voertuig tinkelt er niets.
// Samen spelen: lokaal per speler (de gebeurtenis gaat in de eigen wachtrij, niets in de snapshot); de vondst en de beloning
// blijven zoals ze waren.

export const LOK_R = 40;      // m: verder weg hoor je niets
export const LOK_MIN = 2.5;   // m: dichterbij is het pakken zelf al, geen lokgeluid meer
const LOK_BASIS_HZ = 1175;    // D6
const LOK_GANG = 4;           // halve tonen omhoog tussen veraf en vlakbij

// Het plan voor een afstand: null buiten bereik, anders { interval (s), strength (0..1), freq (Hz) }.
export function lokPlan(dist) {
  if (!Number.isFinite(dist) || dist > LOK_R || dist < LOK_MIN) return null;
  const k = 1 - (dist - LOK_MIN) / (LOK_R - LOK_MIN); // 0 veraf .. 1 vlakbij
  return { interval: 3.6 - 2.7 * k, strength: Math.round((0.2 + 0.8 * k * k) * 1000) / 1000, freq: Math.round(LOK_BASIS_HZ * 2 ** ((k * LOK_GANG) / 12)) };
}

export const maakLokStaat = () => ({ t: 0 });

// Eén beeld: geeft de tik als het tijd is, anders null. dist: afstand tot de dichtstbijzijnde nog niet gevonden vondst (of Infinity).
export function lokTick(staat, dt, dist, { voet = true } = {}) {
  const plan = voet ? lokPlan(dist) : null;
  if (!plan) { staat.t = 0; return null; }
  staat.t -= dt;
  if (staat.t > 0) return null;
  staat.t = plan.interval;
  return plan;
}

// Het pakmoment: drie noten omhoog, losse tonen (delay in s), anders dan het meldgeluid van een gewone prestatie.
export const PAK_NOTEN = Object.freeze([{ freq: 1319, delay: 0 }, { freq: 1568, delay: 0.07 }, { freq: 2093, delay: 0.14 }]);
